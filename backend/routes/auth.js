// ─── backend/routes/auth.js ───────────────────────────────────────────────────
// Defines the HTTP endpoints for user authentication.
// This file wires together: URL + validation rules + controller function.
//
// MOUNTED IN: backend/index.js
//   app.use('/api/auth', authRoutes)
//   So all routes here are prefixed with /api/auth:
//     /register → POST /api/auth/register
//     /login    → POST /api/auth/login
//     /me       → GET  /api/auth/me
//
// IMPORTS FROM:
//   backend/controllers/authController.js → register, login, getMe functions
//   backend/middleware/auth.js            → protect (JWT verification)
//
// CALLED FROM (frontend):
//   frontend/src/pages/RegisterPage.jsx → POST /api/auth/register
//   frontend/src/pages/LoginPage.jsx    → POST /api/auth/login
//   frontend/src/context/AuthContext.jsx → GET /api/auth/me (on startup)
// ──────────────────────────────────────────────────────────────────────────────

const express = require('express');
const { body } = require('express-validator');

// Controller functions — contain the actual business logic
// Defined in: backend/controllers/authController.js
const { register, login, getMe } = require('../controllers/authController');

// protect middleware — verifies the JWT before allowing access to protected routes
// Defined in: backend/middleware/auth.js
const protect = require('../middleware/auth');

// express.Router() creates a mini-app that only handles routes.
// We attach routes to it, then export it for index.js to mount.
const router = express.Router();

// ─── POST /api/auth/register ──────────────────────────────────────────────────
// Route handler chain: [validators] → register
//
// express-validator's body() functions run BEFORE the register controller.
// They validate the request body and store any errors internally.
// The register controller reads those errors with validationResult(req).
//
// If any validation fails, register() returns a 400 error.
// If all pass, register() creates the user and returns a JWT.
//
// Frontend caller: frontend/src/pages/RegisterPage.jsx → handleSubmit()
router.post(
  '/register',
  [
    // .trim() removes whitespace, .isLength() checks min length,
    // .withMessage() sets the error text returned to the frontend
    body('username').trim().isLength({ min: 2 }).withMessage('Username must be at least 2 characters'),
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  register // → backend/controllers/authController.js → register()
);

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
// Route handler chain: [validators] → login
//
// Frontend caller: frontend/src/pages/LoginPage.jsx → handleSubmit()
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Please provide a valid email'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  login // → backend/controllers/authController.js → login()
);

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
// Route handler chain: protect → getMe
//
// protect runs first. If the JWT is missing or invalid, it returns 401 here
// and getMe never runs. If the JWT is valid, protect sets req.user and calls next().
// Then getMe reads req.user and returns the user's info.
//
// Frontend caller: frontend/src/context/AuthContext.jsx → verifyToken()
router.get(
  '/me',
  protect, // → backend/middleware/auth.js → protect()
  getMe    // → backend/controllers/authController.js → getMe()
);

module.exports = router;
