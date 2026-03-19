'use strict';
const { Router } = require('express');
const ctrl = require('../controllers/faculty.controller');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = Router();
const guard  = [verifyToken, requireRole('faculty')];

// GET /api/faculty/students
router.get('/students',                 ...guard, ctrl.getStudents);

// GET /api/faculty/student/:studentId
router.get('/student/:studentId',       ...guard, ctrl.getStudentDetail);

// PUT /api/faculty/student/:studentId  (update name / roll number)
router.put('/student/:studentId',       ...guard, ctrl.updateStudentIdentity);

// POST /api/faculty/marks
router.post('/marks',                   ...guard, ctrl.saveMarks);

// POST /api/faculty/attendance
router.post('/attendance',              ...guard, ctrl.saveAttendance);

// POST /api/faculty/assignments
router.post('/assignments',             ...guard, ctrl.saveAssignments);

// POST /api/faculty/lab
router.post('/lab',                     ...guard, ctrl.saveLab);

// POST /api/faculty/behavior
router.post('/behavior',                ...guard, ctrl.saveBehavior);

// GET /api/faculty/analytics
router.get('/analytics',               ...guard, ctrl.getAnalytics);

// GET /api/faculty/early-warnings
router.get('/early-warnings',          ...guard, ctrl.getEarlyWarnings);

// POST /api/faculty/predict/:studentId
router.post('/predict/:studentId',      ...guard, ctrl.triggerPredict);

module.exports = router;
