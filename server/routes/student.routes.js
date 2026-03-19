'use strict';
const { Router } = require('express');
const ctrl = require('../controllers/student.controller');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = Router();
const guard  = [verifyToken, requireRole('student')];

// GET /api/student/dashboard
router.get('/dashboard', ...guard, ctrl.getDashboard);

// POST /api/student/predict  (self-trigger)
router.post('/predict', ...guard, ctrl.predict);

module.exports = router;
