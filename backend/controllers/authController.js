// ─── backend/controllers/authController.js ───────────────────────────────────
// Contains the business logic for user authentication:
// registering a new account, logging in, and returning current user info.
//
// WHAT IS A CONTROLLER?
//   Routes (routes/auth.js) define the URL and any middleware to run first.
//   Controllers contain the actual logic that runs for each route.
//   Keeping them separate makes each file smaller and easier to test.
//
// CALLED FROM: backend/routes/auth.js
//   POST /api/auth/register → register()
//   POST /api/auth/login    → login()
//   GET  /api/auth/me       → getMe()  (protected — req.user already set by middleware/auth.js)
//
// IMPORTS FROM:
//   backend/models/User.js → to create and query user documents in MongoDB
//
// CALLED FROM (frontend):
//   frontend/src/pages/RegisterPage.jsx → POST /api/auth/register
//   frontend/src/pages/LoginPage.jsx    → POST /api/auth/login
//   frontend/src/context/AuthContext.jsx → GET /api/auth/me
// ──────────────────────────────────────────────────────────────────────────────

const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator'); // reads validation errors set by routes/auth.js
const User = require('../models/User'); // → backend/models/User.js

// ─── signToken (helper) ───────────────────────────────────────────────────────
// Creates and signs a JWT (JSON Web Token) for a given userId.
// Used by both register() and login() — extracted to avoid repetition.
//
// HOW JWT WORKS:
//   jwt.sign(payload, secret, options) creates a token with 3 parts:
//     1. Header    (algorithm info) — base64 encoded
//     2. Payload   (your data, e.g. userId) — base64 encoded — READABLE BY ANYONE
//     3. Signature (header+payload signed with JWT_SECRET) — verifiable only with secret
//
//   The signature prevents tampering: if someone changes the payload,
//   the signature won't match and jwt.verify() will reject it.
//
//   ⚠️ The payload is NOT encrypted — just base64 encoded.
//      NEVER put passwords, credit cards, or sensitive data in a JWT payload.
//
// CALLED BY: register() and login() in this file
const signToken = (userId) => {
  return jwt.sign(
    { userId },              // payload: what data to embed in the token
    process.env.JWT_SECRET,  // secret: used to create the unforgeable signature
    { expiresIn: '7d' }      // token expires in 7 days → user stays logged in for a week
  );
};

// ─── register ────────────────────────────────────────────────────────────────
// POST /api/auth/register
// Creates a new user account and returns a JWT so the user is immediately logged in.
//
// REQUEST BODY (from frontend/src/pages/RegisterPage.jsx):
//   { username: "Alice", email: "alice@example.com", password: "secret123" }
//
// SUCCESS RESPONSE (201 Created):
//   { token: "eyJ...", user: { id, username, email } }
//
// ERROR RESPONSES:
//   400 → validation failed (e.g. password too short) or email already in use
//   500 → unexpected server error
exports.register = async (req, res) => {
  try {
    // validationResult(req) collects all errors set by the validators in routes/auth.js
    // (body('email').isEmail(), body('password').isLength({ min: 6 }), etc.)
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      // Return all validation errors so the frontend can show them
      return res.status(400).json({ errors: errors.array() });
    }

    const { username, email, password } = req.body;

    // Check if this email is already registered.
    // User.findOne returns the first matching document or null.
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already in use' });
    }

    // Create the user. Pass the PLAIN TEXT password here.
    // The pre-save hook in User.js automatically hashes it before writing to MongoDB.
    // User.create() is shorthand for: new User({...}).save()
    const user = await User.create({ username, email, password });

    // Generate a JWT containing the new user's MongoDB _id
    const token = signToken(user._id); // → signToken() above

    // Respond with 201 Created.
    // Include the token and user info — the frontend (RegisterPage.jsx) calls
    // login(token, user) to save these and redirect to the dashboard.
    // IMPORTANT: never include the password in the response.
    res.status(201).json({
      token,
      user: {
        id:       user._id,
        username: user.username,
        email:    user.email,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// ─── login ────────────────────────────────────────────────────────────────────
// POST /api/auth/login
// Checks the email/password against the database and returns a JWT if correct.
//
// REQUEST BODY (from frontend/src/pages/LoginPage.jsx):
//   { email: "alice@example.com", password: "secret123" }
//
// SUCCESS RESPONSE (200 OK):
//   { token: "eyJ...", user: { id, username, email } }
//
// ERROR RESPONSES:
//   400 → validation failed
//   401 → invalid credentials
//   500 → unexpected server error
exports.login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    // Look up the user by email.
    // The password field has select: false in User.js, meaning it's excluded
    // from query results by default. We add .select('+password') to override that —
    // we need the hash to compare with the submitted password.
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      // Security: don't reveal whether the email exists or the password is wrong.
      // Both cases return the exact same error message.
      // (Otherwise an attacker could enumerate valid email addresses.)
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // comparePassword is the instance method defined in User.js.
    // It calls bcrypt.compare(plainPassword, this.password) internally.
    // bcrypt hashes the plain password using the same salt and compares — it never decrypts.
    const isMatch = await user.comparePassword(password); // → User.js → comparePassword()

    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' }); // same vague message
    }

    // Credentials are correct → sign a JWT and return it
    const token = signToken(user._id); // → signToken() above

    res.json({
      token,
      user: {
        id:       user._id,
        username: user.username,
        email:    user.email,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// ─── getMe ────────────────────────────────────────────────────────────────────
// GET /api/auth/me
// Returns the currently logged-in user's information.
// This endpoint is PROTECTED — it only runs after middleware/auth.js has verified
// the JWT and attached the user object to req.user.
//
// CALLED FROM:
//   frontend/src/context/AuthContext.jsx → verifyToken()
//   (Called once on app startup to verify the saved token is still valid)
//
// Since req.user is already set by middleware/auth.js, we just read it and respond.
// No database query needed here.
exports.getMe = async (req, res) => {
  // req.user was attached by the protect middleware in: backend/middleware/auth.js
  // It contains the full user document (minus the password) from MongoDB.
  res.json({
    user: {
      id:       req.user._id,
      username: req.user.username,
      email:    req.user.email,
    },
  });
};
