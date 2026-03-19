const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const bcrypt = require('bcryptjs');

async function run() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });

  try {
    const defaultPassHash = await bcrypt.hash('Student@123', 10);
    console.log('Connecting to database...');
    
    // First, run schema.sql
    const schemaSql = fs.readFileSync(path.join(__dirname, '../database/schema.sql'), 'utf-8');
    
    // Clean and split SQL file
    console.log('Dropping old database to start fresh...');
    await pool.query('DROP DATABASE IF EXISTS aipredictor_db;');
    
    console.log('Running schema setup...');
    await pool.query(schemaSql);
    console.log('Schema loaded successfully!');

    // Connect to the new DB
    await pool.query('USE aipredictor_db;');

    // Load literal dataset
    const studentDataStr = fs.readFileSync(path.join(__dirname, 'student_data.json'), 'utf-8');
    const studentDataArr = JSON.parse(studentDataStr);

    console.log(`Seeding ${studentDataArr.length} students from raw dataset...`);
    const users = [];
    const students = [];
    
    for (const data of studentDataArr) {
        const roll = data.roll;
        
        // Parse CGPA or Status
        let cgpa = null;
        let status = 'Normal';
        const rawStatus = data.status_or_cgpa.trim();
        
        if (rawStatus.toLowerCase().includes('detained')) {
            status = 'Student Detained';
        } else if (rawStatus.toLowerCase().includes('backlog')) {
            status = 'Having Backlog';
        } else {
            cgpa = parseFloat(rawStatus);
        }

        users.push([null, roll, defaultPassHash, 'student']);
        // push: roll_number, name, dept_id, semester, section, cgpa, status
        students.push([roll, 'Student ' + roll, 1, 4, 'Q', cgpa, status]); 
    }

    for (let i = 0; i < users.length; i++) {
        const [uResult] = await pool.query('INSERT INTO users (email, username, password_hash, role) VALUES (?, ?, ?, ?)', users[i]);
        const userId = uResult.insertId;
        await pool.query('INSERT INTO students (roll_number, user_id, name, dept_id, semester, section, cgpa, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
                         [students[i][0], userId, students[i][1], students[i][2], students[i][3], students[i][4], students[i][5], students[i][6]]);
    }

    console.log(`Seeded ${users.length} students successfully.`);
    console.log('Generating realistic academic records...');

    // Fetch subjects
    const [theoryRes] = await pool.query("SELECT id FROM subjects WHERE dept_id=1 AND type='Theory'");
    const [labRes] = await pool.query("SELECT id FROM subjects WHERE dept_id=1 AND type='Lab'");
    const theorySubjects = theoryRes.map(s => s.id);
    const labSubjects = labRes.map(s => s.id);

    // Insert Marks, Attendance, and Predictions
    for (let i = 0; i < studentDataArr.length; i++) {
        const data = studentDataArr[i];
        const roll = data.roll;
        
        const m1 = data.mid1;
        const m2 = data.mid2;
        const asm = data.assignment;
        const ext = data.external;
        const att = data.attendance;

        let totalM1 = 0, totalM2 = 0, totalAsm = 0, totalExt = 0;
        let totalHeld = 0, totalAtt = 0;

        const populateSubject = async (subId, isTheory) => {
            // Apply exact identical marks per subject logic
            const classesHeld = isTheory ? 50 : 15;
            const classesAttended = Math.round(classesHeld * (att / 100)); // calculate count from %
            
            totalHeld += classesHeld;
            totalAtt += classesAttended;

            await pool.query('INSERT INTO attendance (student_roll, subject_id, classes_held, classes_attended) VALUES (?, ?, ?, ?)', 
                             [roll, subId, classesHeld, classesAttended]);

            if (isTheory) {
              totalM1 += m1; totalM2 += m2; totalAsm += asm; totalExt += ext;
              await pool.query('INSERT INTO marks (student_roll, subject_id, mid1, mid2, assignment, external_marks) VALUES (?, ?, ?, ?, ?, ?)', 
                               [roll, subId, m1, m2, asm, ext]);
            } else {
              // Labs: generic mirror mapping scale to exactly 50
              const labScore = (ext / 50) * 50; 
              await pool.query('INSERT INTO marks (student_roll, subject_id, mid1, mid2, assignment, external_marks) VALUES (?, ?, ?, ?, ?, ?)', 
                               [roll, subId, null, null, null, labScore]);
            }
        };

        for (const subId of theorySubjects) await populateSubject(subId, true);
        for (const subId of labSubjects) await populateSubject(subId, false);

        // Precompute Averages
        const theoryCount = theorySubjects.length;
        const avg_m1 = theoryCount ? parseFloat((totalM1 / theoryCount).toFixed(2)) : 0;
        const avg_m2 = theoryCount ? parseFloat((totalM2 / theoryCount).toFixed(2)) : 0;
        const avg_asm = theoryCount ? parseFloat((totalAsm / theoryCount).toFixed(2)) : 0;
        const avg_ext = theoryCount ? parseFloat((totalExt / theoryCount).toFixed(2)) : 0;
        const avg_att_pct = totalHeld ? parseFloat((totalAtt / totalHeld * 100).toFixed(2)) : 0;

        const compositeScore = parseFloat((avg_m1 + avg_m2 + avg_asm + avg_ext).toFixed(2));
        
        let rLevel = 'Low Risk';
        if (students[i][6] === 'Student Detained' || students[i][6] === 'Having Backlog') {
            rLevel = 'High Risk';
        } else if (compositeScore < 40 || avg_att_pct < 75) {
            rLevel = 'High Risk';
        } else if (compositeScore < 60) {
            rLevel = 'Medium Risk';
        }

        // Add Prediction Record
        await pool.query('INSERT INTO predictions (student_roll, risk_level, score, confidence, mid1_avg, mid2_avg, asgn_avg, att_pct) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', 
                         [roll, rLevel, isNaN(compositeScore) ? 0 : compositeScore, 95.0, avg_m1, avg_m2, avg_asm, avg_att_pct]);
    }

    console.log('Finished generating realistic analytics from literal dataset!');
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}

run();
