// ─── backend/middleware/auth.js ───────────────────────────────────────────────
// JWT authentication middleware. Protects routes that require a logged-in user.
//
// HOW MIDDLEWARE WORKS IN EXPRESS:
//   Middleware is a function with signature (req, res, next).
//   - req  → the incoming HTTP request object
//   - res  → the outgoing HTTP response object
//   - next → a function: calling it passes control to the NEXT middleware or route handler
//
//   If you don't call next() (e.g. you call res.status(401).json(...) instead),
//   the request stops here — the route handler never runs.
//
// USED IN:
//   backend/routes/auth.js   → protect on GET /api/auth/me
//   backend/routes/notes.js  → router.use(protect) — protects ALL note routes
//
// IMPORTS FROM:
//   backend/models/User.js → to look up the user after verifying the token
//
// WHAT THE FRONTEND SENDS:
//   Every request includes: Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
//   This header is added automatically by: frontend/src/api/axios.js (request interceptor)
// ──────────────────────────────────────────────────────────────────────────────

const jwt  = require('jsonwebtoken');
const User = require('../models/User'); // → backend/models/User.js

// protect is an async middleware function.
// It's named "protect" because it "protects" routes from unauthenticated access.
const protect = async (req, res, next) => {
  try {
    // ── Step 1: Extract the token from the Authorization header ───────────────
    // The frontend sends: Authorization: Bearer <token>
    // This header is added by the request interceptor in frontend/src/api/axios.js
    const authHeader = req.headers.authorization;

    // If the header is missing or doesn't start with "Bearer ", reject immediately
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token, access denied' });
    }

    // Split "Bearer eyJ..." into ["Bearer", "eyJ..."] and take the token part
    const token = authHeader.split(' ')[1];

    // ── Step 2: Verify the token signature and expiry ─────────────────────────
    // jwt.verify() checks two things:
    //   1. SIGNATURE: Was this token created with our JWT_SECRET?
    //      (prevents attackers from crafting fake tokens)
    //   2. EXPIRY: Is the token still within the 7-day window?
    //      (tokens are signed with expiresIn: '7d' in authController.js)
    //
    // If either check fails, jwt.verify() throws an error → caught in catch block below.
    // JWT_SECRET is set in your .env file. NEVER commit it to git.
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // decoded is now a plain object: { userId: "64a3f...", iat: 1234567, exp: 1234567 }
    // iat = "issued at" timestamp, exp = expiry timestamp
    // userId was embedded when we created the token in authController.js → signToken()

    // ── Step 3: Load the user from the database ───────────────────────────────
    // We could trust the token payload alone, but fetching the user ensures:
    //   - The user account still exists (not deleted after token was issued)
    //   - We have fresh user data (e.g. username if it was updated)
    //
    // .select('-password') excludes the password hash field.
    // The password has select: false in User.js schema, but this is an
    // extra safety measure so the hash never appears in req.user.
    //
    // User model is defined in: backend/models/User.js
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      // Token was valid, but the user was deleted after the token was issued
      return res.status(401).json({ message: 'User not found' });
    }

    // ── Step 4: Attach user to request and pass control forward ───────────────
    // Setting req.user makes the logged-in user available to every
    // route handler that comes after this middleware.
    //
    // Used by:
    //   backend/controllers/authController.js  → getMe() reads req.user
    //   backend/controllers/notesController.js → all functions use req.user._id
    req.user = user;

    next(); // hand off to the next middleware or the actual route handler

  } catch (err) {
    // jwt.verify() can throw:
    //   JsonWebTokenError  → token was tampered with or malformed
    //   TokenExpiredError  → token is past its 7-day expiry
    // Both result in a 401 response.
    //
    // The frontend's response interceptor (frontend/src/api/axios.js) catches
    // this 401 and redirects the user to /login automatically.
    console.error('Auth middleware error:', err.message);
    return res.status(401).json({ message: 'Token invalid or expired' });
  }
};

module.exports = protect;
