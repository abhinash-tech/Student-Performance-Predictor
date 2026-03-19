/**
 * Faculty Controller
 * Data entry and monitoring for faculty members.
 */
'use strict';

const db        = require('../config/db');
const predictor = require('../utils/predictor');

/* ── Guard: reject attempts to modify student identity ──────────
   Called at the top of every faculty write endpoint.
   Returns true if the request was rejected (caller should return).
*/
function _rejectIdentityFields(req, res) {
  // Marks / attendance / behavior endpoints must never touch identity columns.
  // (Identity updates go through the dedicated PUT /student/:id endpoint.)
  const PROTECTED = ['username', 'email'];
  const found = PROTECTED.filter(f => f in req.body);
  if (found.length) {
    res.status(400).json({
      ok: false,
      error: `Field '${found[0]}' is not allowed in this request.`
    });
    return true;
  }
  return false;
}

/* ── GET /api/faculty/students ──────────────────────────────── */
async function getStudents(req, res) {
  try {
    const facultyId = req.user.profileId;
    const { risk, search, semester } = req.query;

    // Get faculty's dept
    const [[fac]] = await db.query('SELECT dept_id FROM faculty WHERE id=?', [facultyId]);
    if (!fac) return res.status(404).json({ ok: false, error: 'Faculty profile not found.' });

    let whereClause = 's.dept_id = ?';
    const params = [fac.dept_id];

    if (semester) { whereClause += ' AND s.semester = ?'; params.push(semester); }
    if (search)   { 
      // Roll-number exact or LIKE search
      whereClause += ' AND (s.name LIKE ? OR s.roll_number LIKE ?)'; 
      params.push(`%${search}%`, `%${search}%`); 
    }

    const [students] = await db.query(
      `SELECT s.roll_number, s.name, s.semester,
              d.name AS dept,
              COALESCE(ROUND(AVG(a.percentage),1), 0) AS avg_att,
              p.risk_level, p.score, p.confidence, p.created_at AS predicted_at
       FROM students s
       LEFT JOIN departments d   ON d.id = s.dept_id
       LEFT JOIN attendance a    ON a.student_roll = s.roll_number
       LEFT JOIN (
         SELECT student_roll, risk_level, score, confidence, created_at,
                ROW_NUMBER() OVER (PARTITION BY student_roll ORDER BY created_at DESC) rn
         FROM predictions
       ) p ON p.student_roll = s.roll_number AND p.rn = 1
       WHERE ${whereClause}
       GROUP BY s.roll_number, s.name, s.semester, d.name, p.risk_level, p.score, p.confidence, p.created_at
       ORDER BY FIELD(p.risk_level,'High Risk','Medium Risk','Low Risk'), s.name`,
      params
    );

    const filtered = risk
      ? students.filter(s => s.risk_level === risk)
      : students;

    return res.json({ ok: true, students: filtered });
  } catch (err) {
    console.error('faculty.getStudents:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load students.' });
  }
}

/* ── GET /api/faculty/student/:studentId ────────────────────── */
async function getStudentDetail(req, res) {
  try {
    const { studentId } = req.params; // roll_number

    const [[student]] = await db.query(
      `SELECT s.*, d.name AS dept FROM students s
       LEFT JOIN departments d ON d.id=s.dept_id WHERE s.roll_number=?`, [studentId]
    );
    
    if (!student) return res.status(404).json({ ok: false, error: 'Student record not found.' });

    const [subjects] = await db.query(
      `SELECT sub.id, sub.code, sub.name AS subject_name, sub.type,
              m.mid1, m.mid2, m.assignment, m.external_marks,
              COALESCE(a.percentage,0) AS attendance_pct,
              COALESCE(a.classes_held,0) AS classes_held,
              COALESCE(a.classes_attended,0) AS classes_attended
       FROM subjects sub
       LEFT JOIN marks m  ON m.subject_id=sub.id AND m.student_roll=?
       LEFT JOIN attendance a      ON a.subject_id=sub.id AND a.student_roll=?
       WHERE sub.dept_id=? AND sub.semester=?
       ORDER BY sub.code`,
      [studentId, studentId, student.dept_id, student.semester]
    );

    const [[behavior]] = await db.query(
      'SELECT * FROM behavior_records WHERE student_roll=?', [studentId]
    );

    const [[pred]] = await db.query(
      `SELECT * FROM predictions WHERE student_roll=? ORDER BY created_at DESC LIMIT 1`, [studentId]
    );

    const [suggestions] = await db.query(
      `SELECT type, message, priority FROM suggestions WHERE student_roll=? AND is_active=1
       ORDER BY FIELD(priority,'high','medium','low')`, [studentId]
    );

    return res.json({ ok: true, student, subjects, behavior: behavior || null, prediction: pred || null, suggestions });
  } catch (err) {
    console.error('faculty.getStudentDetail:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load student profile.' });
  }
}

/* ── POST /api/faculty/marks ─────────────────────────────────── */
async function saveMarks(req, res) {
  try {
    if (_rejectIdentityFields(req, res)) return;
    const { studentId, subjectId, mid1, mid2, assignment, external_marks } = req.body;
    await db.query(
      `INSERT INTO marks (student_roll, subject_id, mid1, mid2, assignment, external_marks)
       VALUES (?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE mid1=VALUES(mid1), mid2=VALUES(mid2), assignment=VALUES(assignment), external_marks=VALUES(external_marks)`,
      [studentId, subjectId, mid1 ?? null, mid2 ?? null, assignment ?? null, external_marks ?? null]
    );
    // Auto-trigger prediction
    const result = await predictor.runPrediction(studentId);
    return res.json({ ok: true, message: 'Marks saved.', prediction: result });
  } catch (err) {
    console.error('faculty.saveMarks:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save marks.' });
  }
}

/* ── POST /api/faculty/attendance ────────────────────────────── */
async function saveAttendance(req, res) {
  try {
    if (_rejectIdentityFields(req, res)) return;
    const { studentId, subjectId, classesHeld, classesAttended } = req.body;
    await db.query(
      `INSERT INTO attendance (student_roll, subject_id, classes_held, classes_attended)
       VALUES (?,?,?,?)
       ON DUPLICATE KEY UPDATE classes_held=VALUES(classes_held), classes_attended=VALUES(classes_attended)`,
      [studentId, subjectId, classesHeld, classesAttended]
    );
    const result = await predictor.runPrediction(studentId);
    return res.json({ ok: true, message: 'Attendance saved.', prediction: result });
  } catch (err) {
    console.error('faculty.saveAttendance:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save attendance.' });
  }
}

/* ── POST /api/faculty/behavior ──────────────────────────────── */
async function saveBehavior(req, res) {
  try {
    if (_rejectIdentityFields(req, res)) return;
    const { studentId, participation, engagement, discipline } = req.body;
    await db.query(
      `INSERT INTO behavior_records (student_roll, participation, engagement, discipline)
       VALUES (?,?,?,?)
       ON DUPLICATE KEY UPDATE participation=VALUES(participation),
         engagement=VALUES(engagement), discipline=VALUES(discipline)`,
      [studentId, participation, engagement, discipline]
    );
    const result = await predictor.runPrediction(studentId);
    return res.json({ ok: true, message: 'Behavior saved.', prediction: result });
  } catch (err) {
    console.error('faculty.saveBehavior:', err);
    return res.status(500).json({ ok: false, error: 'Failed to save behavior.' });
  }
}

/* ── GET /api/faculty/analytics ─────────────────────────────── */
async function getAnalytics(req, res) {
  try {
    const facultyId = req.user.profileId;
    const [[fac]] = await db.query('SELECT dept_id FROM faculty WHERE id=?', [facultyId]);
    if (!fac) return res.status(404).json({ ok: false, error: 'Faculty not found' });

    // 1. Risk distribution
    const [riskDist] = await db.query(
      `SELECT p.risk_level as label, COUNT(*) AS count
       FROM predictions p
       JOIN students s ON s.roll_number = p.student_roll
       JOIN (SELECT student_roll, MAX(created_at) mx FROM predictions GROUP BY student_roll) latest
         ON latest.student_roll = p.student_roll AND latest.mx = p.created_at
       WHERE s.dept_id = ?
       GROUP BY p.risk_level`, [fac.dept_id]
    );

    // 2. Subject avg marks
    const [subjectAvg] = await db.query(
      `SELECT sub.name, ROUND(AVG(IFNULL(m.mid1,0)+IFNULL(m.mid2,0)+IFNULL(m.assignment,0)+IFNULL(m.external_marks,0)), 1) AS avg_marks
       FROM marks m
       JOIN subjects sub ON sub.id = m.subject_id
       JOIN students s   ON s.roll_number  = m.student_roll
       WHERE s.dept_id = ?
       GROUP BY sub.id ORDER BY sub.code`, [fac.dept_id]
    );

    // 3. Attendance Analytics
    const [[attStats]] = await db.query(
      `SELECT 
         ROUND(AVG(a.percentage), 1) AS class_avg,
         SUM(CASE WHEN a.percentage < 75 THEN 1 ELSE 0 END) AS below_75,
         SUM(CASE WHEN a.percentage >= 85 THEN 1 ELSE 0 END) AS above_85
       FROM (
         SELECT student_roll, AVG(percentage) as percentage 
         FROM attendance GROUP BY student_roll
       ) a
       JOIN students s ON s.roll_number = a.student_roll
       WHERE s.dept_id = ?`, [fac.dept_id]
    );

    // 4. MID Performance Trend
    const [[midTrends]] = await db.query(
      `SELECT 
         ROUND(AVG(IFNULL(m.mid1,0)), 1) as avg_mid1,
         ROUND(AVG(IFNULL(m.mid2,0)), 1) as avg_mid2
       FROM marks m
       JOIN students s ON s.roll_number = m.student_roll
       WHERE s.dept_id = ?`, [fac.dept_id]
    );

    // 5. Top Performers
    const [topPerformers] = await db.query(
      `SELECT 
         s.roll_number, s.name, 
         ROUND(SUM(IFNULL(m.mid1,0)+IFNULL(m.mid2,0)+IFNULL(m.assignment,0)+IFNULL(m.external_marks,0)) / COUNT(m.id), 1) as avg_score
       FROM students s
       LEFT JOIN marks m ON s.roll_number = m.student_roll
       WHERE s.dept_id = ?
       GROUP BY s.roll_number, s.name
       ORDER BY avg_score DESC
       LIMIT 5`, [fac.dept_id]
    );

    // 6. Low Attendance Alert
    const [lowAttendance] = await db.query(
      `SELECT s.roll_number, s.name, ROUND(AVG(a.percentage), 1) as attendance_pct
       FROM students s
       JOIN attendance a ON s.roll_number = a.student_roll
       WHERE s.dept_id = ?
       GROUP BY s.roll_number, s.name
       HAVING attendance_pct < 75
       ORDER BY attendance_pct ASC`, [fac.dept_id]
    );

    // 7. Heatmap Generation
    const [heatmap] = await db.query(
      `SELECT 
         s.roll_number, 
         sub.name as subject_name,
         IFNULL(m.mid1,0)+IFNULL(m.mid2,0)+IFNULL(m.assignment,0)+IFNULL(m.external_marks,0) as total_marks,
         IF(IFNULL(m.mid1,0)+IFNULL(m.mid2,0)+IFNULL(m.assignment,0)+IFNULL(m.external_marks,0) < 50, 'High Risk', 
            IF(IFNULL(m.mid1,0)+IFNULL(m.mid2,0)+IFNULL(m.assignment,0)+IFNULL(m.external_marks,0) < 70, 'Medium Risk', 'Low Risk')) as subject_risk
       FROM students s
       JOIN marks m ON s.roll_number = m.student_roll
       JOIN subjects sub ON m.subject_id = sub.id
       WHERE s.dept_id = ?
       ORDER BY s.roll_number, sub.code`, [fac.dept_id]
    );

    return res.json({ 
      ok: true, 
      riskDist, 
      subjectAvg,
      attStats: attStats || { class_avg: 0, below_75: 0, above_85: 0 },
      midTrends: midTrends || { avg_mid1: 0, avg_mid2: 0 },
      topPerformers,
      lowAttendance,
      heatmap
    });
  } catch (err) {
    console.error('faculty.getAnalytics:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load analytics.' });
  }
}

/* ── POST /api/faculty/predict/:studentId ────────────────────── */
async function triggerPredict(req, res) {
  try {
    const { studentId } = req.params;
    const result = await predictor.runPrediction(studentId);
    return res.json({ ok: true, prediction: result });
  } catch (err) {
    console.error('faculty.triggerPredict:', err);
    return res.status(500).json({ ok: false, error: 'Prediction failed.' });
  }
}

// Deprecated routes (handled in marks/attendance directly now)
async function saveAssignments(req, res) { return res.json({ ok: true }); }
async function saveLab(req, res)         { return res.json({ ok: true }); }

/* ── PUT /api/faculty/student/:studentId ──────────────────────
   Allows faculty to update student name and/or roll number.
   Validates format, checks uniqueness, then cascades the new
   roll_number to all child tables manually (no ON UPDATE CASCADE). */
async function updateStudentIdentity(req, res) {
  const conn = await db.getConnection();
  try {
    const oldRoll = req.params.studentId;          // current roll_number
    let { name, roll_number: newRoll } = req.body;

    // ─ 1. Basic presence check
    if (!name || !name.trim()) {
      return res.status(400).json({ ok: false, error: 'Student Name must not be empty.' });
    }
    name = name.trim();
    newRoll = (newRoll || '').trim().toUpperCase();

    if (!newRoll) {
      return res.status(400).json({ ok: false, error: 'Roll Number must not be empty.' });
    }

    // ─ 2. Format validation (Q01–Q66 or LEQ01–LEQ04)
    const validQ   = /^Q(0[1-9]|[1-5]\d|6[0-6])$/;
    const validLEQ = /^LEQ0[1-4]$/;
    if (!validQ.test(newRoll) && !validLEQ.test(newRoll)) {
      return res.status(400).json({
        ok: false,
        error: `Invalid Roll Number format. Accepted formats: Q01–Q66 or LEQ01–LEQ04.`
      });
    }

    // ─ 3. Uniqueness check (allow same-roll update = name-only change)
    if (newRoll !== oldRoll.toUpperCase()) {
      const [[dup]] = await conn.query(
        'SELECT roll_number FROM students WHERE roll_number = ?', [newRoll]
      );
      if (dup) {
        return res.status(409).json({
          ok: false,
          error: 'Roll Number already exists. Please use a unique value.'
        });
      }
    }

    // ─ 4. Verify student exists
    const [[student]] = await conn.query(
      'SELECT roll_number, user_id FROM students WHERE roll_number = ?', [oldRoll]
    );
    if (!student) {
      return res.status(404).json({ ok: false, error: 'Student not found.' });
    }

    await conn.beginTransaction();

    const rollChanged = newRoll !== oldRoll.toUpperCase();

    if (rollChanged) {
      // ─ 5a. Cascade: update child tables BEFORE changing PK
      //   (FK constraints prevent changing PK while children reference it,
      //    so we temporarily update children first using raw SQL — possible
      //    because we are inside a transaction and FK checks fire at commit)

      // Disable FK checks for this session to allow PK-before-child update
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');

      await conn.query('UPDATE marks            SET student_roll = ? WHERE student_roll = ?', [newRoll, oldRoll]);
      await conn.query('UPDATE attendance        SET student_roll = ? WHERE student_roll = ?', [newRoll, oldRoll]);
      await conn.query('UPDATE behavior_records  SET student_roll = ? WHERE student_roll = ?', [newRoll, oldRoll]);
      await conn.query('UPDATE predictions       SET student_roll = ? WHERE student_roll = ?', [newRoll, oldRoll]);
      await conn.query('UPDATE suggestions       SET student_roll = ? WHERE student_roll = ?', [newRoll, oldRoll]);

      // Update the PK itself
      await conn.query(
        'UPDATE students SET roll_number = ?, name = ? WHERE roll_number = ?',
        [newRoll, name, oldRoll]
      );

      // Also update username in users table to match new roll (students log in by username = roll_number)
      await conn.query(
        'UPDATE users SET username = ? WHERE id = ?',
        [newRoll, student.user_id]
      );

      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    } else {
      // ─ 5b. Name-only change
      await conn.query('UPDATE students SET name = ? WHERE roll_number = ?', [name, oldRoll]);
    }

    await conn.commit();
    return res.json({
      ok: true,
      message: 'Student details updated successfully.',
      student: { roll_number: newRoll, name }
    });
  } catch (err) {
    await conn.rollback().catch(() => {});
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    console.error('faculty.updateStudentIdentity:', err);
    return res.status(500).json({ ok: false, error: 'Failed to update student details.' });
  } finally {
    conn.release();
  }
}

/* ── GET /api/faculty/early-warnings ─────────────────────────── */
async function getEarlyWarnings(req, res) {
  try {
    const facultyId = req.user.profileId;
    const [[fac]] = await db.query('SELECT dept_id FROM faculty WHERE id=?', [facultyId]);
    if (!fac) return res.status(404).json({ ok: false, error: 'Faculty not found' });

    // Aggregate query fetching all required signals for each student
    const [students] = await db.query(`
      SELECT 
        s.roll_number, s.name, s.status,
        IFNULL(a.att_pct, 0) as att_pct,
        IFNULL(m.avg_marks, 0) as avg_marks,
        IFNULL(m.asgn_rate, 0) as asgn_rate,
        IFNULL(m.failing_subjects, 0) as failing_subjects,
        p.risk_level
      FROM students s
      LEFT JOIN (
        SELECT student_roll, ROUND(AVG(percentage), 1) as att_pct FROM attendance GROUP BY student_roll
      ) a ON s.roll_number = a.student_roll
      LEFT JOIN (
        SELECT 
          student_roll, 
          ROUND(AVG(IFNULL(mid1,0)+IFNULL(mid2,0)+IFNULL(assignment,0)+IFNULL(external_marks,0)), 1) as avg_marks,
          SUM(CASE WHEN assignment IS NOT NULL AND assignment > 0 THEN 1 ELSE 0 END) / COUNT(id) * 100 as asgn_rate,
          SUM(CASE WHEN (IFNULL(mid1,0)+IFNULL(mid2,0)+IFNULL(assignment,0)+IFNULL(external_marks,0)) < 40 THEN 1 ELSE 0 END) as failing_subjects
        FROM marks GROUP BY student_roll
      ) m ON s.roll_number = m.student_roll
      LEFT JOIN (
        SELECT student_roll, risk_level, ROW_NUMBER() OVER(PARTITION BY student_roll ORDER BY created_at DESC) as rn
        FROM predictions
      ) p ON s.roll_number = p.student_roll AND p.rn = 1
      WHERE s.dept_id = ?
    `, [fac.dept_id]);

    let alerts = [];
    let summary = { total: 0, high: 0, medium: 0, low: 0 };

    students.forEach(st => {
      let priority = null;
      let reasons = [];
      let recommendation = "";

      // Rule evaluation
      if (st.status === 'Student Detained') {
        priority = 'High';
        reasons.push('Student Detained Status');
        recommendation = "Contact admin immediately. Student is detained.";
      } 
      else if (st.att_pct < 50 || st.avg_marks < 40 || st.failing_subjects >= 2) {
        priority = 'High';
        if (st.att_pct < 50) reasons.push(`attendance severely low (${st.att_pct}%)`);
        if (st.avg_marks < 40) reasons.push(`critical average marks (${st.avg_marks})`);
        if (st.failing_subjects >= 2) reasons.push(`failing ${st.failing_subjects} subjects`);
        recommendation = "Schedule an urgent academic counseling session and notify parents.";
      }
      else if ((st.att_pct >= 50 && st.att_pct < 75) || (st.avg_marks >= 40 && st.avg_marks < 50) || st.risk_level === 'High Risk') {
        priority = 'Medium';
        if (st.att_pct < 75) reasons.push(`attendance below 75% (${st.att_pct}%)`);
        if (st.avg_marks < 50) reasons.push(`average marks below passing (${st.avg_marks})`);
        if (st.risk_level === 'High Risk') reasons.push(`AI mapped High Risk trajectory`);
        recommendation = "Encourage the student to attend at least the next 5 classes and assign remedial materials.";
      }
      else if (st.asgn_rate < 60 || st.risk_level === 'Medium Risk') {
        priority = 'Low';
        if (st.asgn_rate < 60) reasons.push(`poor assignment completion (${Math.round(st.asgn_rate)}%)`);
        if (st.risk_level === 'Medium Risk') reasons.push(`AI mapped Medium Risk trajectory`);
        recommendation = "Recommend extra practice for missing assignments to boost aggregate performance.";
      }

      if (priority) {
        summary.total++;
        if (priority === 'High') summary.high++;
        else if (priority === 'Medium') summary.medium++;
        else if (priority === 'Low') summary.low++;

        let causeStr = "Flagged for " + reasons.join(', ') + ".";

        alerts.push({
          roll_number: st.roll_number,
          name: st.name,
          att_pct: st.att_pct,
          avg_marks: st.avg_marks,
          risk_level: st.risk_level || 'N/A',
          priority: priority,
          reason: causeStr,
          recommendation: recommendation
        });
      }
    });

    // Sort High -> Medium -> Low
    const pOrder = { 'High': 1, 'Medium': 2, 'Low': 3 };
    alerts.sort((a,b) => pOrder[a.priority] - pOrder[b.priority]);

    return res.json({ ok: true, summary, alerts });
  } catch (err) {
    console.error('faculty.getEarlyWarnings:', err);
    return res.status(500).json({ ok: false, error: 'Failed to load early warnings.' });
  }
}

module.exports = {
  getStudents, getStudentDetail,
  saveMarks, saveAttendance, saveAssignments, saveLab, saveBehavior,
  getAnalytics, triggerPredict, getEarlyWarnings,
  updateStudentIdentity
};
