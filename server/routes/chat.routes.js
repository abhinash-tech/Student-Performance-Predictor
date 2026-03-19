/**
 * server/routes/chat.routes.js
 * ─────────────────────────────────────────────────────────────
 * Defines POST endpoint handling chatbot communications.
 */

const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chat.controller');
const authMiddleware = require('../middleware/auth');

// Validates the JWT Token automatically parsing req.user
router.post('/', authMiddleware.verifyToken, chatController.handleChat);

module.exports = router;
