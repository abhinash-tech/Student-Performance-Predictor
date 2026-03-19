/**
 * Admin Controller
 * Full system management: users, departments, subjects, analytics.
 */
'use strict';

const bcrypt = require('bcryptjs');
const db     = require('../config/db');

/* ── GET /api/admin/users ────────────────────────────────────── */
async function getUsers(req, res) {
  try {
    const { role, search, dept } = req.query;
    let where = '1=1';
    const params = [];

    if (role) { where += ' AND u.role = ?'; params.push(role); }
    if (search) {
      where += ' AND (u.email LIKE ? OR u.username LIKE ? OR s.name LIKE ? OR f.name LIKE ? OR s.roll_number LIKE ? OR f.faculty_code LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const [rows] = await db.query(
      `SELECT u.id, u.email, u.role, u.is_active, u.created_at,
              COALESCE(s.name, f.name, 'Admin') AS name,
              COALESCE(s.roll_number, f.faculty_code) AS code,
              COALESCE(sd.name, fd.name) AS dept_name
       FROM users u
       LEFT JOIN students s  ON s.user_id  = u.id
       LEFT JOIN faculty  f  ON f.user_id  = u.id
       LEFT JOIN departments sd ON sd.id = s.dept_id
       LEFT JOIN departments fd ON fd.id = f.dept_id
       WHERE ${where}
       ORDER BY u.created_at DESC`, params
    );
    return res.json({ ok: true, users: rows });
  } catch (err) {
    console.error('admin.getUsers:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load users.' });
  }
}

/* ── POST /api/admin/users ───────────────────────────────────── */
async function addUser(req, res) {
  try {
    const { email, password, role, name, code, deptId } = req.body;
    if (!email || !password || !role) {
      return res.status(400).json({ ok: false, error: 'Email, password and role are required.' });
    }

    const hash = await bcrypt.hash(password, 10);
    const [r] = await db.query(
      'INSERT INTO users (email, password_hash, role) VALUES (?,?,?)',
      [email.toLowerCase(), hash, role]
    );
    const userId = r.insertId;

    if (role === 'student') {
      await db.query(
        'INSERT INTO students (user_id, roll_number, name, dept_id, semester) VALUES (?,?,?,?,1)',
        [userId, code || `STU${userId}`, name || email, deptId || 1]
      );
    } else if (role === 'faculty') {
      await db.query(
        'INSERT INTO faculty (user_id, faculty_code, name, dept_id) VALUES (?,?,?,?)',
        [userId, code || `FAC${userId}`, name || email, deptId || 1]
      );
    }

    return res.status(201).json({ ok: true, message: 'User created.', userId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ ok: false, error: 'Email already exists.' });
    }
    console.error('admin.addUser:', err);
    return res.status(500).json({ ok: false, error: 'Failed to create user.' });
  }
}

/* ── PUT /api/admin/users/:id ────────────────────────────────── */
async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { is_active, password, name } = req.body;

    if (is_active !== undefined) {
      await db.query('UPDATE users SET is_active=? WHERE id=?', [is_active ? 1 : 0, id]);
    }
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await db.query('UPDATE users SET password_hash=? WHERE id=?', [hash, id]);
    }
    if (name) {
      await db.query('UPDATE students SET name=? WHERE user_id=?', [name, id]);
      await db.query('UPDATE faculty  SET name=? WHERE user_id=?', [name, id]);
    }

    return res.json({ ok: true, message: 'User updated.' });
  } catch (err) {
    console.error('admin.updateUser:', err);
    return res.status(500).json({ ok: false, error: 'Failed to update user.' });
  }
}

/* ── DELETE /api/admin/users/:id ─────────────────────────────── */
async function deleteUser(req, res) {
  try {
    const { id } = req.params;
    // Soft delete
    await db.query('UPDATE users SET is_active=0 WHERE id=?', [id]);
    return res.json({ ok: true, message: 'User deactivated.' });
  } catch (err) {
    console.error('admin.deleteUser:', err);
    return res.status(500).json({ ok: false, error: 'Failed to delete user.' });
  }
}

/* ── GET /api/admin/departments ──────────────────────────────── */
async function getDepartments(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT d.*, COUNT(DISTINCT s.roll_number) AS student_count, COUNT(DISTINCT f.id) AS faculty_count
       FROM departments d
       LEFT JOIN students s ON s.dept_id = d.id
       LEFT JOIN faculty  f ON f.dept_id = d.id
       GROUP BY d.id ORDER BY d.name`
    );
    return res.json({ ok: true, departments: rows });
  } catch (err) {
    console.error('admin.getDepartments:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load departments.' });
  }
}

/* ── POST /api/admin/departments ─────────────────────────────── */
async function addDepartment(req, res) {
  try {
    const { name, code } = req.body;
    if (!name || !code) return res.status(400).json({ ok: false, error: 'Name and code required.' });
    await db.query('INSERT INTO departments (name, code) VALUES (?,?)', [name, code.toUpperCase()]);
    return res.status(201).json({ ok: true, message: 'Department created.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Department code already exists.' });
    return res.status(500).json({ ok: false, error: 'Failed to create department.' });
  }
}

/* ── GET /api/admin/subjects ─────────────────────────────────── */
async function getSubjects(req, res) {
  try {
    const [rows] = await db.query(
      `SELECT sub.*, d.name AS dept_name, f.name AS faculty_name
       FROM subjects sub
       LEFT JOIN departments d ON d.id = sub.dept_id
       LEFT JOIN faculty f     ON f.id = sub.faculty_id
       ORDER BY d.code, sub.semester, sub.code`
    );
    return res.json({ ok: true, subjects: rows });
  } catch (err) {
    return res.status(500).json({ ok: false, error: 'Failed to load subjects.' });
  }
}

/* ── POST /api/admin/subjects ────────────────────────────────── */
async function addSubject(req, res) {
  try {
    const { code, name, deptId, semester, facultyId, credits } = req.body;
    await db.query(
      'INSERT INTO subjects (code, name, dept_id, semester, faculty_id, credits) VALUES (?,?,?,?,?,?)',
      [code, name, deptId, semester, facultyId || null, credits || 3]
    );
    return res.status(201).json({ ok: true, message: 'Subject created.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ ok: false, error: 'Subject code already exists.' });
    return res.status(500).json({ ok: false, error: 'Failed to create subject.' });
  }
}

/* ── GET /api/admin/analytics ────────────────────────────────── */
async function getAnalytics(req, res) {
  try {
    // System stats
    const [[totals]] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role='student' AND is_active=1) AS total_students,
         (SELECT COUNT(*) FROM users WHERE role='faculty' AND is_active=1) AS total_faculty,
         (SELECT COUNT(*) FROM departments) AS total_depts,
         (SELECT COUNT(*) FROM predictions) AS total_predictions`
    );

    // Risk distribution (latest per student)
    const [riskDist] = await db.query(
      `SELECT p.risk_level, COUNT(*) AS count
       FROM predictions p
       JOIN (SELECT student_roll, MAX(created_at) mx FROM predictions GROUP BY student_roll) latest
         ON latest.student_roll = p.student_roll AND latest.mx = p.created_at
       GROUP BY p.risk_level`
    );

    // Per-department summary
    const [deptSummary] = await db.query(
      `SELECT d.name AS dept, d.code,
              COUNT(DISTINCT s.roll_number) AS students,
              COUNT(DISTINCT f.id) AS faculty,
              ROUND(AVG(a.percentage),1) AS avg_att,
              ROUND(AVG(COALESCE(m.mid1,0) + COALESCE(m.mid2,0) + COALESCE(m.assignment,0) + COALESCE(m.external_marks,0)), 1) AS avg_score
       FROM departments d
       LEFT JOIN students s   ON s.dept_id = d.id
       LEFT JOIN faculty  f   ON f.dept_id = d.id
       LEFT JOIN attendance a ON a.student_roll = s.roll_number
       LEFT JOIN marks m      ON m.student_roll = s.roll_number
       GROUP BY d.id ORDER BY d.name`
    );

    // Trend: predictions per month
    const [trend] = await db.query(
      `SELECT DATE_FORMAT(created_at,'%b %Y') AS month,
              risk_level, COUNT(*) AS count
       FROM predictions
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY month, risk_level ORDER BY MIN(created_at)`
    );

    return res.json({ ok: true, totals, riskDist, deptSummary, trend });
  } catch (err) {
    console.error('admin.getAnalytics:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load analytics.' });
  }
}

module.exports = {
  getUsers, addUser, updateUser, deleteUser,
  getDepartments, addDepartment,
  getSubjects, addSubject,
  getAnalytics,
};
