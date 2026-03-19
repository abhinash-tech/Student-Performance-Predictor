'use strict';
const { Router } = require('express');
const ctrl = require('../controllers/admin.controller');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = Router();
const guard  = [verifyToken, requireRole('admin')];

// Users
router.get   ('/users',         ...guard, ctrl.getUsers);
router.post  ('/users',         ...guard, ctrl.addUser);
router.put   ('/users/:id',     ...guard, ctrl.updateUser);
router.delete('/users/:id',     ...guard, ctrl.deleteUser);

// Departments
router.get   ('/departments',   ...guard, ctrl.getDepartments);
router.post  ('/departments',   ...guard, ctrl.addDepartment);

// Subjects
router.get   ('/subjects',      ...guard, ctrl.getSubjects);
router.post  ('/subjects',      ...guard, ctrl.addSubject);

// Analytics
router.get   ('/analytics',     ...guard, ctrl.getAnalytics);

module.exports = router;
