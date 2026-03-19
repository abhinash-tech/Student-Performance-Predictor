const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../server/.env') });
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
    const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
    
    // Clean and split SQL file
    console.log('Dropping old database to start fresh...');
    await pool.query('DROP DATABASE IF EXISTS aipredictor_db;');
    
    console.log('Running schema setup...');
    await pool.query(schemaSql);
    console.log('Schema loaded successfully!');

    // Connect to the new DB
    await pool.query('USE aipredictor_db;');

    // Now insert students Q01-Q66
    console.log('Seeding Q01-Q66 students...');
    const users = [];
    const students = [];
    for (let i = 1; i <= 66; i++) {
      const roll = `Q${i.toString().padStart(2, '0')}`;
      users.push([null, roll, defaultPassHash, 'student']);
      students.push([roll, 'Student ' + roll, 2, 4]); // IT dept, semester 4
    }
    
    // LEQ01-LEQ04
    for (let i = 1; i <= 4; i++) {
        const roll = `LEQ${i.toString().padStart(2, '0')}`;
        users.push([null, roll, defaultPassHash, 'student']);
        students.push([roll, 'Student ' + roll, 2, 4]);
    }

    for (let i = 0; i < users.length; i++) {
      const [uResult] = await pool.query('INSERT INTO users (email, username, password_hash, role) VALUES (?, ?, ?, ?)', users[i]);
      const userId = uResult.insertId;
      await pool.query('INSERT INTO students (roll_number, user_id, name, dept_id, semester) VALUES (?, ?, ?, ?, ?)', 
                       [students[i][0], userId, students[i][1], students[i][2], students[i][3]]);
    }
    console.log(`Seeded ${users.length} students successfully.`);
    process.exit(0);
  } catch(e) {
    console.error(e);
    process.exit(1);
  }
}

run();
