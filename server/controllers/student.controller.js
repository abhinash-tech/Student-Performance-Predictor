/**
 * Student Controller
 * All endpoints are scoped to req.user.profileId (the students.roll_number for the logged-in student)
 */
'use strict';

const db        = require('../config/db');
const predictor = require('../utils/predictor');

/* ── GET /api/student/dashboard ──────────────────────────────── */
async function getDashboard(req, res) {
  try {
    const studentId = req.user.profileId; // This is the roll_number
    if (!studentId) return res.status(404).json({ ok: false, error: 'Student profile not found.' });

    // 1. Student profile
    const [[student]] = await db.query(
      `SELECT s.name, s.roll_number, s.semester, s.dept_id, d.name AS dept
       FROM students s LEFT JOIN departments d ON s.dept_id=d.id
       WHERE s.roll_number=?`, [studentId]
    );

    if (!student) return res.status(404).json({ ok: false, error: 'Student not found in DB.' });

    // 2. Overview stats
    const [[attRow]] = await db.query(
      `SELECT ROUND(AVG(percentage),1) AS avg_att FROM attendance WHERE student_roll=?`, [studentId]
    );

    const [[marksRow]] = await db.query(
      `SELECT 
         AVG(IFNULL(mid1,0) + IFNULL(mid2,0) + IFNULL(assignment,0) + IFNULL(external_marks,0)) AS overall_avg,
         COUNT(assignment) AS completed_assignments,
         COUNT(*) AS total_subjects
       FROM marks WHERE student_roll=?`, [studentId]
    );

    const [[labRow]] = await db.query(
      `SELECT AVG(IFNULL(m.mid1,0) + IFNULL(m.mid2,0) + IFNULL(m.assignment,0) + IFNULL(m.external_marks,0)) AS lab_pct 
       FROM marks m JOIN subjects s ON m.subject_id = s.id 
       WHERE m.student_roll=? AND s.type='Lab'`,
      [studentId]
    );

    const avgMarks = parseFloat(marksRow?.overall_avg || 0);
    const asgnPct = marksRow?.total_subjects > 0 
      ? Math.round((marksRow.completed_assignments / marksRow.total_subjects) * 100) 
      : 0;

    // 3. Latest prediction
    const [[pred]] = await db.query(
      `SELECT risk_level, score, confidence, created_at
       FROM predictions WHERE student_roll=? ORDER BY created_at DESC LIMIT 1`, [studentId]
    );

    // 4. Subject-wise data
    const [subjects] = await db.query(
      `SELECT sub.name AS subject_name, sub.code, sub.type,
              m.mid1, m.mid2, m.assignment, m.external_marks,
              COALESCE(a.percentage,0) AS attendance_pct
       FROM subjects sub
       LEFT JOIN marks m  ON m.subject_id=sub.id AND m.student_roll=?
       LEFT JOIN attendance a      ON a.subject_id=sub.id AND a.student_roll=?
       WHERE sub.dept_id = ?
         AND sub.semester = ?
       ORDER BY sub.code`,
      [studentId, studentId, student.dept_id, student.semester]
    );

    const subjectData = subjects.map(s => {
      const mid1 = parseFloat(s.mid1 || 0);
      const mid2 = parseFloat(s.mid2 || 0);
      const asgn = parseFloat(s.assignment || 0);
      const ext  = parseFloat(s.external_marks || 0);
      
      const totalScore = mid1 + mid2 + asgn + ext;
      const avgPct = totalScore.toFixed(1);
      
      let status = 'N/A';
      if (totalScore >= 80)      status = 'Excellent';
      else if (totalScore >= 60) status = 'Good';
      else if (totalScore >= 40) status = 'Average';
      else if (totalScore > 0)   status = 'At Risk';
      
      return { 
        ...s, 
        total: totalScore, 
        avg_pct: parseFloat(avgPct), 
        status 
      };
    });

    // 5. Suggestions
    const [suggestions] = await db.query(
      `SELECT type, message, priority FROM suggestions
       WHERE student_roll=? AND is_active=1 ORDER BY
         FIELD(priority,'high','medium','low')`, [studentId]
    );

    return res.json({
      ok: true,
      student,
      stats: {
        attendance:  parseFloat(attRow?.avg_att || 0),
        avgMarks:    parseFloat(avgMarks.toFixed(1)),
        assignments: asgnPct,
        labScore:    parseFloat(labRow?.lab_pct || 0).toFixed(1),
      },
      prediction: pred || null,
      subjects:   subjectData,
      suggestions,
    });
  } catch (err) {
    console.error('student.getDashboard:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load dashboard data.' });
  }
}

/* ── POST /api/student/predict ─────────────────────────────────── */
async function predict(req, res) {
  try {
    const studentId = req.user.profileId; // roll_number
    const result = await predictor.runPrediction(studentId);
    return res.json({ ok: true, prediction: result });
  } catch (err) {
    console.error('student.predict:', err);
    return res.status(500).json({ ok: false, error: 'Prediction failed.' });
  }
}

module.exports = { getDashboard, predict };
