/**
 * MySQL Connection Pool
 * Uses mysql2/promise for async/await support.
 * Future: swap to an ORM or cloud DB by changing this file only.
 */
'use strict';

const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = mysql.createPool({
  host:            process.env.DB_HOST     || 'localhost',
  port:            parseInt(process.env.DB_PORT || '3306'),
  user:            process.env.DB_USER     || 'root',
  password:        process.env.DB_PASSWORD || '',
  database:        process.env.DB_NAME     || 'aipredictor_db',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:          0,
  charset:         'utf8mb4',
  timezone:        '+00:00',
});

// Verify connection on startup
pool.getConnection()
  .then(conn => {
    console.log('✅ MySQL connected to:', process.env.DB_NAME || 'aipredictor_db');
    conn.release();
  })
  .catch(err => {
    console.error('❌ MySQL connection failed:', err.message);
    console.error('   → Check your .env DB_HOST / DB_USER / DB_PASSWORD / DB_NAME');
  });

module.exports = pool;
