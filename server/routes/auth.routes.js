'use strict';
const { Router } = require('express');
const ctrl = require('../controllers/auth.controller');
const { verifyToken } = require('../middleware/auth');

const router = Router();

// POST /api/auth/register
router.post('/register', ctrl.register);

// POST /api/auth/login
router.post('/login', ctrl.login);

// GET /api/auth/me  (protected)
router.get('/me', verifyToken, ctrl.me);

module.exports = router;
