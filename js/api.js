/**
 * js/api.js — Frontend API Client
 * ─────────────────────────────────────────────────────────────
 * Centralises all fetch() calls to the Express backend.
 * Stores JWT in localStorage under key 'ap_token'.
 * Exposes a global `API` object used by all HTML pages.
 *
 * Usage in HTML scripts:
 *   const data = await API.get('/student/dashboard');
 *   await API.post('/faculty/marks', { studentId, subjectId, ia1, ia2 });
 */

(function (global) {
  'use strict';

  // ── Config ───────────────────────────────────────────────────
  // When served from the Express server (localhost:5000) the origin is automatic.
  // When opened as file:// the base URL points to localhost:5000.
  const BASE_URL = (() => {
    if (location.protocol === 'file:') return 'http://localhost:5000/api';
    return `${location.origin}/api`;
  })();

  const TOKEN_KEY   = 'ap_token';
  const SESSION_KEY = 'ap_user';

  // ── Token helpers ─────────────────────────────────────────────
  function getToken()       { return localStorage.getItem(TOKEN_KEY); }
  function setToken(t)      { localStorage.setItem(TOKEN_KEY, t); }
  function clearToken()     { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(SESSION_KEY); }

  function getSession()     { try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; } }
  function setSession(u)    { localStorage.setItem(SESSION_KEY, JSON.stringify(u)); }
  function isLoggedIn()     { return !!getToken() && !!getSession(); }

  // ── Core fetch ────────────────────────────────────────────────
  // BUG FIX: Never throw — always return { ok:false, error } so callers
  // can reliably reach their setLoading(false) cleanup line.
  // BUG FIX: Don't auto-redirect on 401 during login/register calls —
  // those legitimately return 401 for wrong credentials.
  async function request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token   = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const opts = { method, headers };
    if (body !== undefined) opts.body = JSON.stringify(body);

    let res, data;
    try {
      res  = await fetch(`${BASE_URL}${path}`, opts);
      data = await res.json().catch(() => ({}));
    } catch (e) {
      // Network error (server down, CORS blocked, etc.)
      return {
        ok: false,
        error: 'Cannot reach server. Make sure the server is running on http://localhost:5000',
      };
    }

    // Auto-redirect on 401 only for protected API routes (not auth endpoints)
    const isAuthPath = path.startsWith('/auth/');
    if (res.status === 401 && !isAuthPath) {
      clearToken();
      location.href = location.protocol === 'file:'
        ? 'index.html'
        : '/index.html';
      return { ok: false, error: 'Session expired.' };
    }

    return data;
  }

  const get    = (path)        => request('GET',    path);
  const post   = (path, body)  => request('POST',   path, body);
  const put    = (path, body)  => request('PUT',    path, body);
  const del    = (path)        => request('DELETE', path);

  // ── Auth actions ──────────────────────────────────────────────
  async function login(credentials) {
    const data = await post('/auth/login', credentials);
    if (data?.ok) {
      setToken(data.token);
      setSession(data.user);
    }
    return data;  // always returns an object, never throws
  }

  async function register(payload) {
    return await post('/auth/register', payload);
  }

  function logout() {
    clearToken();
    location.href = location.protocol === 'file:' ? 'index.html' : '/index.html';
  }

  function switchAccount() {
    if (confirm('Switch account and return to login page?')) {
      clearToken();
      location.href = location.protocol === 'file:' ? 'index.html' : '/index.html';
    }
  }

  // ── Route guard ───────────────────────────────────────────────
  // BUG FIX: Use root-relative paths (/page.html) so redirect works
  // correctly whether the app is on file:// or http://localhost:5000
  function requireAuth(role) {
    const user = getSession();
    const loginPage = location.protocol === 'file:'
      ? `${role}-login.html`
      : `/${role}-login.html`;

    if (!user || !getToken()) {
      location.href = loginPage;
      return null;
    }
    if (role && user.role !== role) {
      location.href = loginPage;
      return null;
    }
    return user;
  }

  // ── UI Helpers ────────────────────────────────────────────────
  /**
   * Display a toast notification.
   * @param {string} message
   * @param {'success'|'error'|'info'|'warning'} type
   */
  function toast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const el    = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `
      <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
      <span class="toast-msg">${message}</span>
      <button class="toast-close" onclick="this.parentElement.remove()">✕</button>`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }

  /**
   * Show field-level errors on a form.
   * @param {Object} errors  — { fieldId: 'message', ... }
   */
  function showErrors(errors) {
    // Clear previous
    document.querySelectorAll('.form-error.show').forEach(el => {
      el.classList.remove('show'); el.textContent = '';
    });
    document.querySelectorAll('.form-input.error').forEach(el => el.classList.remove('error'));

    for (const [field, msg] of Object.entries(errors)) {
      const errEl   = document.getElementById(`err-${field}`);
      const inputEl = document.getElementById(field);
      if (errEl)   { errEl.textContent = msg; errEl.classList.add('show'); }
      if (inputEl) inputEl.classList.add('error');
    }
  }

  /**
   * Toggle button loading state.
   * @param {string|HTMLElement} btnOrId
   * @param {boolean} loading
   * @param {string} [loadingText]
   */
  function setLoading(btnOrId, loading, loadingText = 'Loading…') {
    const btn = typeof btnOrId === 'string' ? document.getElementById(btnOrId) : btnOrId;
    if (!btn) return;
    if (loading) {
      btn._originalText  = btn.innerHTML;
      btn.innerHTML      = `<span class="spinner"></span> ${loadingText}`;
      btn.disabled       = true;
    } else {
      if (btn._originalText !== undefined) btn.innerHTML = btn._originalText;
      btn.disabled = false;
    }
  }

  /**
   * Populate sidebar/header elements with logged-in user's info.
   * Looks for: #session-name, #session-id, .session-avatar-el
   */
  function populateUserInfo() {
    const u = getSession();
    if (!u) return;

    const nameEls = document.querySelectorAll('#session-name, #session-name-header');
    nameEls.forEach(el => { el.textContent = el.id === 'session-name' ? (u.name || u.email) : (u.name || '').split(' ')[0]; });

    const idEl = document.getElementById('session-id');
    if (idEl) {
      const parts = [];
      if (u.rollNumber || u.facultyCode) parts.push(u.rollNumber || u.facultyCode);
      if (u.dept) parts.push(u.dept);
      idEl.textContent = parts.join(' · ');
    }

    // Avatar initials
    document.querySelectorAll('.session-avatar-el').forEach(el => {
      const initials = (u.name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
      el.textContent = initials;
    });
  }

  // ── Public API ────────────────────────────────────────────────
  global.API = {
    // HTTP methods
    get, post, put, delete: del,

    // Auth
    login, register, logout, requireAuth, switchAccount,
    getSession, isLoggedIn, clearToken,

    // UI
    toast, showErrors, setLoading, populateUserInfo,
  };

})(window);
