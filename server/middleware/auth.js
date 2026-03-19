/**
 * JWT Authentication Middleware + RBAC Role Guard
 */
'use strict';

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'aipredictor_dev_secret';

/**
 * verifyToken — validates Authorization: Bearer <token>
 * Attaches decoded payload to req.user
 */
function verifyToken(req, res, next) {
  const header = req.headers['authorization'] || req.headers['Authorization'];

  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, error: 'No token provided. Please log in.' });
  }

  const token = header.slice(7);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;   // { id, userId, role, email, name }
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ ok: false, error: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ ok: false, error: 'Invalid token.' });
  }
}

/**
 * requireRole(...roles) — RBAC guard
 * Usage:  router.get('/path', verifyToken, requireRole('admin'), handler)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ ok: false, error: 'Unauthorized.' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        ok: false,
        error: `Access denied. This route requires role: ${roles.join(' or ')}.`,
      });
    }
    next();
  };
}

module.exports = { verifyToken, requireRole };
