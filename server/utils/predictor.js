/**
 * AI Prediction Engine
 *
 * Weighted scoring algorithm → risk classification
 * Future: replace score computation with a trained ML model endpoint.
 *
 * Score Formula:
 *   score = (mid_avg  × 0.35)
 *         + (attendance   × 0.25)
 *         + (asgn_avg     × 0.20)
 *         + (lab_pct      × 0.20)
 *
 * Risk Levels:
 *   score ≥ 70 → Low Risk
 *   score 50–69 → Medium Risk
 *   score < 50  → High Risk
 */
'use strict';

const db = require('../config/db');

/**
 * Gather all academic metrics for a student, compute score, classify risk,
 * persist to predictions table, and regenerate improvement suggestions.
 *
 * @param {string} studentId - roll_number
 * @returns {Promise<{ risk_level, score, confidence, details }>}
 */
async function runPrediction(studentId) {
  // ── 1. Fetch internal marks (MID1, MID2, Assignment) for Theory subjects
  const [theoryMarks] = await db.query(
    `SELECT m.mid1, m.mid2, m.assignment, m.external_marks
     FROM marks m JOIN subjects s ON m.subject_id = s.id
     WHERE m.student_roll = ? AND s.type='Theory'`,
    [studentId]
  );

  let mid1Total = 0, mid2Total = 0, asgnTotal = 0, count = 0;
  for (const m of theoryMarks) {
    if (m.mid1 !== null) mid1Total += (parseFloat(m.mid1) / 20) * 100;
    if (m.mid2 !== null) mid2Total += (parseFloat(m.mid2) / 20) * 100;
    if (m.assignment !== null) asgnTotal += (parseFloat(m.assignment) / 10) * 100;
    count++;
  }
  
  const mid1_avg = count > 0 ? mid1Total / count : 0;
  const mid2_avg = count > 0 ? mid2Total / count : 0;
  const mid_avg = (mid1_avg + mid2_avg) / 2;
  const asgn_avg = count > 0 ? asgnTotal / count : 0;

  // ── 2. Fetch attendance ────────────────────────────────────
  const [att] = await db.query(
    `SELECT AVG(percentage) AS avg_att FROM attendance WHERE student_roll = ?`,
    [studentId]
  );
  const at_pct = parseFloat(att[0]?.avg_att || 0);

  // ── 3. Fetch lab performance ───────────────────────────────
  const [labMarks] = await db.query(
    `SELECT m.mid1, m.mid2, m.assignment, m.external_marks
     FROM marks m JOIN subjects s ON m.subject_id = s.id
     WHERE m.student_roll = ? AND s.type='Lab'`,
    [studentId]
  );

  let labTotal = 0, labCount = 0;
  for (const m of labMarks) {
     const t = (parseFloat(m.mid1||0) + parseFloat(m.mid2||0) + parseFloat(m.assignment||0) + parseFloat(m.external_marks||0));
     labTotal += t;
     labCount++;
  }
  const lab_pct = labCount > 0 ? (labTotal / labCount) : 0; // Out of 100

  // ── 4. Weighted score ──────────────────────────────────────
  const score = (
    mid_avg      * 0.35 +
    at_pct       * 0.25 +
    asgn_avg     * 0.20 +
    lab_pct      * 0.20
  );

  // ── 5. Classify risk ───────────────────────────────────────
  let risk_level;
  if      (score >= 70) risk_level = 'Low Risk';
  else if (score >= 50) risk_level = 'Medium Risk';
  else                  risk_level = 'High Risk';

  // Confidence: higher score → more confident (75–98%)
  const confidence = Math.min(98, Math.max(60, 75 + ((score - 50) / 50) * 23));

  // ── 6. Persist prediction ──────────────────────────────────
  await db.query(
    `INSERT INTO predictions
     (student_roll, risk_level, score, confidence, mid1_avg, mid2_avg, asgn_avg, att_pct, lab_pct)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [studentId, risk_level,
     score.toFixed(2), confidence.toFixed(2),
     mid1_avg.toFixed(2), mid2_avg.toFixed(2), asgn_avg.toFixed(2),
     at_pct.toFixed(2), lab_pct.toFixed(2)]
  );

  // ── 7. Regenerate improvement suggestions ─────────────────
  await db.query(`DELETE FROM suggestions WHERE student_roll = ?`, [studentId]);

  const suggestions = buildSuggestions({
    risk_level, mid_avg, at_pct, asgn_avg, lab_pct
  });

  if (suggestions.length) {
    const rows = suggestions.map(s => [studentId, s.type, s.message, s.priority]);
    await db.query(
      `INSERT INTO suggestions (student_roll, type, message, priority) VALUES ?`,
      [rows]
    );
  }

  return {
    risk_level,
    score: parseFloat(score.toFixed(2)),
    confidence: parseFloat(confidence.toFixed(2)),
    details: {
      mid_avg:      parseFloat(mid_avg.toFixed(2)),
      at_pct:       parseFloat(at_pct.toFixed(2)),
      asgn_avg:     parseFloat(asgn_avg.toFixed(2)),
      lab_pct:      parseFloat(lab_pct.toFixed(2)),
    },
  };
}

/**
 * Build human-readable improvement suggestions based on metric thresholds.
 */
function buildSuggestions({ risk_level, mid_avg, at_pct, asgn_avg, lab_pct }) {
  const s = [];

  if (at_pct < 75) {
    s.push({
      type: 'attendance',
      message: `⚠️ Your average attendance is ${at_pct.toFixed(1)}%, which is below the 75% minimum requirement. Attend all remaining classes to avoid academic penalties.`,
      priority: at_pct < 60 ? 'high' : 'medium',
    });
  }

  if (mid_avg < 60) {
    s.push({
      type: 'marks',
      message: `📖 Your mid-term average is ${mid_avg.toFixed(1)}%. Focus on weak subjects and practice past-year papers to improve before the external exams.`,
      priority: mid_avg < 45 ? 'high' : 'medium',
    });
  }

  if (asgn_avg < 80) {
    s.push({
      type: 'assignments',
      message: `📝 Your assignment score average is ${asgn_avg.toFixed(0)}%. Submit all pending assignments promptly to improve your overall score.`,
      priority: asgn_avg < 60 ? 'high' : 'medium',
    });
  }

  if (lab_pct < 70) {
    s.push({
      type: 'lab',
      message: `🔬 Your lab performance score is ${lab_pct.toFixed(1)}%. Practice lab exercises and review experiment procedures to score better in upcoming lab evaluations.`,
      priority: 'medium',
    });
  }

  if (risk_level === 'Low Risk') {
    s.push({
      type: 'excellence',
      message: `✅ Excellent performance! You are on track with Low Risk classification. Continue maintaining your strong attendance and assessment scores. Consider joining competitive coding or research opportunities.`,
      priority: 'low',
    });
  }

  return s;
}

module.exports = { runPrediction };
