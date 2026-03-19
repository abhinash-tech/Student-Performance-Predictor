/**
 * Auth Controller
 * Handles: register, login (all roles), /me
 */
'use strict';

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const db     = require('../config/db');

const JWT_SECRET  = process.env.JWT_SECRET  || 'aipredictor_dev_secret';
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '7d';

/* ── helpers ─────────────────────────────────────────────────── */

function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function isInstitutionEmail(email) {
  const blocked = ['gmail.com','yahoo.com','yahoo.in','outlook.com','hotmail.com',
                   'hotmail.in','rediffmail.com','icloud.com','aol.com','protonmail.com'];
  const domain = email.split('@')[1]?.toLowerCase().trim();
  return domain && !blocked.includes(domain);
}

/* ── POST /api/auth/register ──────────────────────────────────── */
async function register(req, res) {
  try {
    const { role, name, email, password, studentId, facultyId, department } = req.body;

    if (!['student','faculty'].includes(role)) {
      return res.status(400).json({ ok: false, error: 'Invalid role for registration.' });
    }
    if (!email || !password || !name) {
      return res.status(400).json({ ok: false, error: 'Name, email and password are required.' });
    }
    if (!isInstitutionEmail(email)) {
      return res.status(400).json({ ok: false, error: 'Only institutional email addresses are accepted.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ ok: false, error: 'Password must be at least 8 characters.' });
    }

    // Check existing
    const [existing] = await db.query(
      'SELECT id FROM users WHERE email = ? AND role = ?', [email.toLowerCase(), role]
    );
    if (existing.length) {
      return res.status(409).json({ ok: false, error: 'An account with this email already exists for this role.' });
    }

    // Hash password
    const hash = await bcrypt.hash(password, 10);

    // Insert user
    const [userResult] = await db.query(
      'INSERT INTO users (email, password_hash, role) VALUES (?,?,?)',
      [email.toLowerCase(), hash, role]
    );
    const userId = userResult.insertId;

    // Get dept id
    let deptId = null;
    if (department) {
      const [dept] = await db.query('SELECT id FROM departments WHERE name = ? OR code = ?', [department, department]);
      deptId = dept[0]?.id || null;
    }

    // Insert profile
    if (role === 'student') {
      const rollNumber = studentId || `STU${userId}`;
      await db.query(
        'INSERT INTO students (user_id, roll_number, name, dept_id, semester) VALUES (?,?,?,?,1)',
        [userId, rollNumber, name.trim(), deptId || 1]
      );
    } else {
      const code = facultyId || `FAC${userId}`;
      await db.query(
        'INSERT INTO faculty (user_id, faculty_code, name, dept_id) VALUES (?,?,?,?)',
        [userId, code, name.trim(), deptId || 1]
      );
    }

    return res.status(201).json({ ok: true, message: 'Account created successfully.' });
  } catch (err) {
    console.error('register error:', err);
    return res.status(500).json({ ok: false, error: 'Server error during registration.' });
  }
}

/* ── POST /api/auth/login ─────────────────────────────────────── */
async function login(req, res) {
  try {
    const { email, password, username, role } = req.body;

    let user;

    // Admin login by username
    if (role === 'admin' && username) {
      const [rows] = await db.query(
        "SELECT * FROM users WHERE username = ? AND role = 'admin' AND is_active = 1",
        [username.trim()]
      );
      user = rows[0];
    } else if (role === 'student' && username) {
      const [rows] = await db.query(
        "SELECT * FROM users WHERE username = ? AND role = 'student' AND is_active = 1",
        [username.trim()]
      );
      user = rows[0];
    } else if (email) {
      const [rows] = await db.query(
        'SELECT * FROM users WHERE email = ? AND is_active = 1',
        [email.toLowerCase()]
      );
      user = rows[0];
    } else {
      return res.status(400).json({ ok: false, error: 'Email or username is required.' });
    }

    if (!user) {
      return res.status(401).json({ ok: false, errors: { email: 'Account not found. Please register first.' } });
    }

    // Role check
    if (role && user.role !== role) {
      return res.status(401).json({ ok: false, errors: { email: `No ${role} account found for these credentials.` } });
    }

    // Password check
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ ok: false, errors: { password: 'Incorrect password. Please try again.' } });
    }

    // Fetch profile info
    let profileId = null, profileName = user.email, extraInfo = {};

    if (user.role === 'student') {
      const [p] = await db.query(
        `SELECT s.roll_number, s.name, d.name AS dept_name, s.semester
         FROM students s LEFT JOIN departments d ON s.dept_id=d.id
         WHERE s.user_id = ?`, [user.id]
      );
      if (p[0]) {
        profileId   = p[0].roll_number;
        profileName = p[0].name;
        extraInfo   = { rollNumber: p[0].roll_number, dept: p[0].dept_name, semester: p[0].semester };
      }
    } else if (user.role === 'faculty') {
      const [p] = await db.query(
        `SELECT f.id, f.name, f.faculty_code, d.name AS dept_name
         FROM faculty f LEFT JOIN departments d ON f.dept_id=d.id
         WHERE f.user_id = ?`, [user.id]
      );
      if (p[0]) {
        profileId   = p[0].id;
        profileName = p[0].name;
        extraInfo   = { facultyCode: p[0].faculty_code, dept: p[0].dept_name };
      }
    } else {
      profileName = 'Admin';
    }

    const tokenPayload = {
      userId:    user.id,
      profileId,
      role:      user.role,
      email:     user.email,
      name:      profileName,
      ...extraInfo,
    };

    const token = signToken(tokenPayload);

    return res.json({
      ok: true,
      token,
      user: tokenPayload,
    });
  } catch (err) {
    console.error('login error:', err);
    return res.status(500).json({ ok: false, error: 'Server error during login.' });
  }
}

/* ── GET /api/auth/me ─────────────────────────────────────────── */
async function me(req, res) {
  return res.json({ ok: true, user: req.user });
}

module.exports = { register, login, me };
