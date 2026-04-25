// ─── backend/index.js ─────────────────────────────────────────────────────────
// The entry point of the Express server.
// Sets up middleware, mounts routes, connects to MongoDB, and starts listening.
//
// HOW A REQUEST TRAVELS THROUGH THIS FILE:
//   Browser request arrives
//     → CORS middleware checks the origin
//     → express.json() parses the JSON body
//     → route middleware forwards to the right router
//         /api/auth/*  → routes/auth.js  → controllers/authController.js
//         /api/notes/* → routes/notes.js → controllers/notesController.js
//
// IMPORTS FROM:
//   backend/routes/auth.js   → auth endpoints (register, login, getMe)
//   backend/routes/notes.js  → notes CRUD endpoints
// ──────────────────────────────────────────────────────────────────────────────

const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
require('dotenv').config(); // reads .env file and loads variables into process.env
                            // e.g. process.env.MONGO_URI, process.env.JWT_SECRET

// Route files — each handles a group of related endpoints
const authRoutes = require('./routes/auth');   // → backend/routes/auth.js
const noteRoutes = require('./routes/notes');  // → backend/routes/notes.js

const app = express(); // creates the Express application

// ─── Middleware ───────────────────────────────────────────────────────────────
// Middleware are functions that run on EVERY incoming request, in order,
// before reaching the route handler. Think of them as a pipeline.

// ── CORS (Cross-Origin Resource Sharing) ─────────────────────────────────────
// Browsers block JavaScript from making requests to a different domain unless
// the server explicitly allows it. This middleware adds the right HTTP headers.
//
// Without CORS: your React app on localhost:5173 would be blocked from
// reaching your Express server on localhost:5000 — the browser would refuse.
//
// CLIENT_URL is set in your .env file (e.g. http://localhost:5173 in dev,
// or https://your-vercel-app.vercel.app in production).
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true, // allows cookies/auth headers to be sent cross-origin
}));

// ── JSON body parser ──────────────────────────────────────────────────────────
// Parses the request body from a raw JSON string into a JavaScript object.
// Without this, req.body would always be undefined in your controllers.
//
// The 10mb limit is necessary because images are sent as base64 strings,
// which are much larger than plain text. A 2MB image becomes ~2.7MB in base64.
// This matches the per-image limit enforced in frontend/src/components/NoteModal.jsx.
app.use(express.json({ limit: '10mb' }));

// ─── Routes ──────────────────────────────────────────────────────────────────
// Route files are "mounted" at a base path.
// Any request starting with /api/auth is handled by routes/auth.js.
// Any request starting with /api/notes is handled by routes/notes.js.
//
// Example:
//   POST /api/auth/login  → routes/auth.js handles /login
//   GET  /api/notes       → routes/notes.js handles /
//   PUT  /api/notes/123   → routes/notes.js handles /123
app.use('/api/auth',  authRoutes); // → backend/routes/auth.js
app.use('/api/notes', noteRoutes); // → backend/routes/notes.js

// Simple health-check endpoint.
// You can visit http://localhost:5000 in the browser to verify the server is up.
app.get('/', (req, res) => {
  res.json({ message: 'Notes API is running' });
});

// ─── Database connection ──────────────────────────────────────────────────────
// We connect to MongoDB FIRST, then start the HTTP server.
// This ensures the server never accepts requests it can't fulfill
// because the database isn't ready yet.
//
// MONGO_URI is set in your .env file.
// It looks like: mongodb+srv://user:password@cluster.mongodb.net/dbname
// You get this URL from MongoDB Atlas after creating a cluster.
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    // Start the HTTP server only after DB is ready
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    // Exit with code 1 (failure). No point running if we have no database.
    // Without this, the server would start but crash on every request.
    process.exit(1);
  });
