/**
 * AI Student Performance Predictor — Express Server
 * ─────────────────────────────────────────────────
 * Start: cd server && node server.js
 * Dev:   cd server && npm run dev    (requires nodemon)
 */
'use strict';

require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');

// Import route modules
const authRoutes    = require('./routes/auth.routes');
const studentRoutes = require('./routes/student.routes');
const facultyRoutes = require('./routes/faculty.routes');
const adminRoutes   = require('./routes/admin.routes');
const chatRoutes    = require('./routes/chat.routes');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ───────────────────────────────────────────────────
app.use(cors({
  origin: '*',            // allows file:// and localhost origins
  methods: ['GET','POST','PUT','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Serve static frontend files ──────────────────────────────────
// This allows opening the app via http://localhost:5000 instead of file://
app.use(express.static(path.join(__dirname, '..')));

// ── API Routes ───────────────────────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api/admin',   adminRoutes);
app.use('/api/chat',    chatRoutes);

// ── Health check ─────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({
    ok:      true,
    service: 'AI Predictor API',
    version: '1.0.0',
    time:    new Date().toISOString(),
  });
});

// ── 404 fallback ─────────────────────────────────────────────────
app.use('/api/*', (req, res) => {
  res.status(404).json({ ok: false, error: `API route not found: ${req.method} ${req.path}` });
});

// ── SPA fallback (serve index.html for any non-API route) ────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// ── Global error handler ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ ok: false, error: 'Internal server error.' });
});

// ── Start server ─────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 AI Predictor Server running on http://localhost:${PORT}`);
  console.log(`   API base:  http://localhost:${PORT}/api`);
  console.log(`   Frontend:  http://localhost:${PORT}`);
  console.log(`   Health:    http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
