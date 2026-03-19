/**
 * ============================================================
 *  AI Student Performance Predictor
 *  js/auth.js  —  Central Authentication Module
 *
 *  Architecture is designed to be API-ready:
 *   • AuthStore   → swap localStorage calls for fetch() later
 *   • AuthValidator → pure functions, no side effects
 *   • SessionManager → manages the active session
 * ============================================================
 */

'use strict';

/* ─────────────────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────────────────── */

/** Storage keys */
const KEYS = {
  USERS:   'aipredictor_users',
  SESSION: 'aipredictor_session',
};

/** Predefined admin accounts (no public registration).
 *  Future: replace this array with an API call.           */
const ADMIN_ACCOUNTS = [
  { username: 'admin',       password: 'Admin@123', name: 'Super Admin',    role: 'admin' },
  { username: 'dept_admin',  password: 'Dept@2024', name: 'Dept Admin',     role: 'admin' },
];

/** Blocked public email domains */
const BLOCKED_DOMAINS = [
  'gmail.com', 'yahoo.com', 'yahoo.in',
  'outlook.com', 'hotmail.com', 'hotmail.in',
  'rediffmail.com', 'icloud.com', 'aol.com',
  'protonmail.com', 'zoho.com',
];

/** Redirect targets per role */
const DASHBOARDS = {
  student: 'student-dashboard.html',
  faculty: 'faculty-dashboard.html',
  admin:   'admin-dashboard.html',
};

/** Login page per role */
const LOGIN_PAGES = {
  student: 'student-login.html',
  faculty: 'faculty-login.html',
  admin:   'admin-login.html',
};


/* ─────────────────────────────────────────────────────────────
   AUTH STORE
   Responsible for all user data persistence.
   Future backend: swap each method body for a fetch() call.
───────────────────────────────────────────────────────────── */
const AuthStore = {

  /** Return all registered users (students + faculty) */
  getUsers() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.USERS)) || [];
    } catch {
      return [];
    }
  },

  /** Persist the users array */
  _saveUsers(users) {
    localStorage.setItem(KEYS.USERS, JSON.stringify(users));
  },

  /** Find a standard user (student/faculty) by email */
  findByEmail(email) {
    const normalised = email.trim().toLowerCase();
    return this.getUsers().find(u => u.email === normalised) || null;
  },

  /** Find a standard user by email AND role */
  findByEmailAndRole(email, role) {
    const normalised = email.trim().toLowerCase();
    return this.getUsers().find(u => u.email === normalised && u.role === role) || null;
  },

  /** Add a new user. Returns { ok, error } */
  addUser(userData) {
    const users = this.getUsers();
    const email = userData.email.trim().toLowerCase();

    // Duplicate check (same email + same role)
    const existing = users.find(u => u.email === email && u.role === userData.role);
    if (existing) {
      return { ok: false, error: 'An account with this email already exists for this role.' };
    }

    users.push({
      ...userData,
      email,
      createdAt: new Date().toISOString(),
    });
    this._saveUsers(users);
    return { ok: true };
  },

  /** Match an admin account from the predefined list */
  findAdmin(username, password) {
    return ADMIN_ACCOUNTS.find(
      a => a.username === username.trim() && a.password === password
    ) || null;
  },
};


/* ─────────────────────────────────────────────────────────────
   AUTH VALIDATOR
   Pure validation functions — no storage access, no redirects.
───────────────────────────────────────────────────────────── */
const AuthValidator = {

  /**
   * Returns true only if the email domain is NOT in the blocked list.
   * Future: could additionally regex-check against a whitelist from API.
   */
  isInstitutionEmail(email) {
    if (!email || !email.includes('@')) return false;
    const domain = email.split('@')[1]?.toLowerCase().trim();
    if (!domain) return false;
    return !BLOCKED_DOMAINS.includes(domain);
  },

  /** Validate basic email format */
  isValidEmailFormat(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  },

  /**
   * Password rules:
   *  • minimum 8 characters
   *  • at least one uppercase letter
   *  • at least one digit
   */
  validatePassword(password) {
    if (!password || password.length < 8) {
      return { ok: false, error: 'Password must be at least 8 characters.' };
    }
    if (!/[A-Z]/.test(password)) {
      return { ok: false, error: 'Password must contain at least one uppercase letter.' };
    }
    if (!/[0-9]/.test(password)) {
      return { ok: false, error: 'Password must contain at least one number.' };
    }
    return { ok: true };
  },

  /** Validate a complete registration payload. Returns { ok, errors: {} } */
  validateRegistration({ role, name, studentId, facultyId, email, password, confirmPassword }) {
    const errors = {};

    // Name (student only)
    if (role === 'student' && !name?.trim()) {
      errors.name = 'Full name is required.';
    }

    // ID checks
    if (role === 'student' && !studentId?.trim()) {
      errors.studentId = 'Roll Number is required.';
    }
    if (role === 'faculty' && !facultyId?.trim()) {
      errors.facultyId = 'Faculty ID is required.';
    }

    // Email
    if (!email?.trim()) {
      errors.email = 'Email is required.';
    } else if (!this.isValidEmailFormat(email)) {
      errors.email = 'Enter a valid email address.';
    } else if (!this.isInstitutionEmail(email)) {
      errors.email = 'Only institutional email addresses are accepted (e.g. your college email). Public emails like Gmail are not allowed.';
    }

    // Password
    const pwCheck = this.validatePassword(password);
    if (!pwCheck.ok) {
      errors.password = pwCheck.error;
    }

    // Confirm password
    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    return { ok: Object.keys(errors).length === 0, errors };
  },

  /** Validate login inputs. Returns { ok, errors: {} } */
  validateLoginInput({ email, password }) {
    const errors = {};
    if (!email?.trim()) {
      errors.email = 'Email is required.';
    } else if (!this.isValidEmailFormat(email)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    return { ok: Object.keys(errors).length === 0, errors };
  },

  /** Check plain-text password match (replace with bcrypt/API later) */
  checkPassword(inputPassword, storedPassword) {
    return inputPassword === storedPassword;
  },
};


/* ─────────────────────────────────────────────────────────────
   SESSION MANAGER
   Single source of truth for "who is logged in".
───────────────────────────────────────────────────────────── */
const SessionManager = {

  /** Write session to localStorage */
  _writeSession(user) {
    const session = {
      userId:    user.email || user.username,
      name:      user.name,
      email:     user.email || null,
      role:      user.role,
      studentId: user.studentId || null,
      facultyId: user.facultyId || null,
      loginAt:   new Date().toISOString(),
    };
    localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
    return session;
  },

  /** Read current session. Returns null if not logged in. */
  getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.SESSION)) || null;
    } catch {
      return null;
    }
  },

  /** Returns true if a valid session exists */
  isLoggedIn() {
    return this.getCurrentUser() !== null;
  },

  /** Clear session */
  clearSession() {
    localStorage.removeItem(KEYS.SESSION);
  },

  /**
   * Route guard — call at top of every dashboard page.
   * If the current session role doesn't match 'requiredRole',
   * redirect to the appropriate login page.
   */
  requireAuth(requiredRole) {
    const user = this.getCurrentUser();
    if (!user || user.role !== requiredRole) {
      // Preserve intended destination for post-login redirect (future use)
      sessionStorage.setItem('aipredictor_redirect', window.location.href);
      window.location.replace(LOGIN_PAGES[requiredRole] || 'index.html');
      return false;
    }
    return true;
  },

  /** Log out and redirect to the landing page */
  logout() {
    this.clearSession();
    window.location.replace('index.html');
  },
};


/* ─────────────────────────────────────────────────────────────
   PUBLIC Auth API
   This is the only thing HTML pages need to import.
───────────────────────────────────────────────────────────── */
const Auth = {

  /* ── Registration ───────────────────────────────────────── */
  /**
   * Register a new student or faculty member.
   * @param {object} data  { role, name, studentId|facultyId, email, password, confirmPassword }
   * @returns {{ ok: boolean, error?: string, errors?: object }}
   */
  register(data) {
    const validation = AuthValidator.validateRegistration(data);
    if (!validation.ok) {
      return { ok: false, errors: validation.errors };
    }

    const result = AuthStore.addUser({
      role:      data.role,
      name:      data.name?.trim()       || (data.role === 'faculty' ? 'Faculty Member' : 'Student'),
      email:     data.email.trim().toLowerCase(),
      password:  data.password,           // future: hash before storing
      studentId: data.studentId?.trim()  || null,
      facultyId: data.facultyId?.trim()  || null,
      department: data.department?.trim() || null,
    });

    return result;
  },

  /* ── Student / Faculty Login ────────────────────────────── */
  /**
   * Login a student or faculty member.
   * @param {string} email
   * @param {string} password
   * @param {'student'|'faculty'} role
   * @returns {{ ok: boolean, errors?: object, error?: string, user?: object }}
   */
  login(email, password, role) {
    // 1. Input validation
    const inputCheck = AuthValidator.validateLoginInput({ email, password });
    if (!inputCheck.ok) return { ok: false, errors: inputCheck.errors };

    // 2. Institution email check
    if (!AuthValidator.isInstitutionEmail(email)) {
      return {
        ok: false,
        errors: {
          email: 'Only institutional email addresses are accepted. Public emails (Gmail, Yahoo, etc.) are not allowed.',
        },
      };
    }

    // 3. Look up user by email + role
    const user = AuthStore.findByEmailAndRole(email, role);
    if (!user) {
      return {
        ok: false,
        errors: {
          email: `No ${role} account found for this email. Please register first.`,
        },
      };
    }

    // 4. Password check
    if (!AuthValidator.checkPassword(password, user.password)) {
      return {
        ok: false,
        errors: { password: 'Incorrect password. Please try again.' },
      };
    }

    // 5. Create session & redirect
    const session = SessionManager._writeSession(user);
    return { ok: true, user: session };
  },

  /* ── Admin Login ────────────────────────────────────────── */
  /**
   * Login an admin with username + password.
   * @param {string} username
   * @param {string} password
   * @returns {{ ok: boolean, errors?: object, user?: object }}
   */
  loginAdmin(username, password) {
    const errors = {};
    if (!username?.trim()) errors.username = 'Admin username is required.';
    if (!password)         errors.password = 'Password is required.';
    if (Object.keys(errors).length) return { ok: false, errors };

    const admin = AuthStore.findAdmin(username, password);
    if (!admin) {
      return {
        ok: false,
        errors: { password: 'Invalid admin credentials.' },
      };
    }

    const session = SessionManager._writeSession(admin);
    return { ok: true, user: session };
  },

  /* ── Session helpers (proxy) ────────────────────────────── */
  getCurrentUser: () => SessionManager.getCurrentUser(),
  isLoggedIn:     () => SessionManager.isLoggedIn(),
  requireAuth:    (role) => SessionManager.requireAuth(role),
  logout:         () => SessionManager.logout(),

  /* ── UI helpers (shared across pages) ───────────────────── */

  /**
   * Display field-level errors on the form.
   * Expects: error span IDs like `err-${fieldName}`, input IDs matching fieldName.
   */
  showErrors(errors) {
    // Clear old errors first
    document.querySelectorAll('.form-error').forEach(el => {
      el.textContent = ''; el.style.display = 'none';
    });
    document.querySelectorAll('.form-input, .form-select').forEach(el => {
      el.classList.remove('error');
    });

    Object.entries(errors).forEach(([field, message]) => {
      const errEl  = document.getElementById(`err-${field}`);
      const inputEl = document.getElementById(`field-${field}`);
      if (errEl)   { errEl.textContent = message; errEl.style.display = 'block'; }
      if (inputEl) { inputEl.classList.add('error'); }
    });
  },

  /** Set button to loading state. Returns restore function. */
  setLoading(btn, text = '⏳ Please wait…') {
    const original = btn.innerHTML;
    btn.innerHTML = text;
    btn.disabled = true;
    return () => { btn.innerHTML = original; btn.disabled = false; };
  },

  /** Toast notification */
  toast(message, type = 'info', duration = 4500) {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span class="toast-msg">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>`;
    container.appendChild(el);
    setTimeout(() => el.remove(), duration);
  },

  /**
   * Redirect to the correct dashboard (with a brief delay for UX).
   * @param {'student'|'faculty'|'admin'} role
   */
  redirectToDashboard(role, delay = 800) {
    setTimeout(() => {
      window.location.href = DASHBOARDS[role] || 'index.html';
    }, delay);
  },

  /** Redirect to the correct login page */
  redirectToLogin(role, delay = 0) {
    setTimeout(() => {
      window.location.href = LOGIN_PAGES[role] || 'index.html';
    }, delay);
  },

  /** Populate user info in dashboard sidebar/header from session */
  populateUserInfo() {
    const user = SessionManager.getCurrentUser();
    if (!user) return;

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

    setEl('session-name',      user.name);
    setEl('session-email',     user.email || '');
    setEl('session-id',        user.studentId || user.facultyId || user.userId || '');
    setEl('session-role',      user.role?.charAt(0).toUpperCase() + user.role?.slice(1));
    setEl('session-avatar',    _initials(user.name));

    // Avatar elements
    document.querySelectorAll('.session-avatar-el').forEach(el => {
      el.textContent = _initials(user.name);
    });
  },
};

/** Helper: get initials from a name */
function _initials(name = '') {
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '??';
}

/* Expose Auth globally */
window.Auth = Auth;
