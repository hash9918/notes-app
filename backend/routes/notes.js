// ─── backend/routes/notes.js ──────────────────────────────────────────────────
// Defines all HTTP endpoints for notes (CRUD).
// Every route here requires a valid JWT — no exceptions.
//
// MOUNTED IN: backend/index.js
//   app.use('/api/notes', noteRoutes)
//   So all routes here are prefixed with /api/notes:
//     GET    /api/notes      → fetch all notes for the logged-in user
//     POST   /api/notes      → create a new note
//     PUT    /api/notes/:id  → update a note by ID
//     DELETE /api/notes/:id  → delete a note by ID
//
// IMPORTS FROM:
//   backend/middleware/auth.js          → protect (JWT verification)
//   backend/controllers/notesController.js → getNotes, createNote, updateNote, deleteNote
//
// CALLED FROM (frontend):
//   frontend/src/pages/DashboardPage.jsx → fetchNotes, handleCreate, handleUpdate, handleDelete
// ──────────────────────────────────────────────────────────────────────────────

const express = require('express');
const protect = require('../middleware/auth'); // → backend/middleware/auth.js

// Controller functions that contain the actual logic for each operation
// Defined in: backend/controllers/notesController.js
const {
  getNotes,
  createNote,
  updateNote,
  deleteNote,
} = require('../controllers/notesController');

const router = express.Router();

// ── Apply protect to ALL routes in this router ────────────────────────────────
// router.use(protect) is equivalent to adding protect to EVERY route below.
// This means: if you forget to add protect to a new route, it's still protected.
// Any request without a valid JWT is rejected here before reaching the controllers.
//
// After protect runs successfully, req.user is set to the logged-in user.
// Controllers use req.user._id to ensure users can only access their own notes.
//
// protect is defined in: backend/middleware/auth.js
router.use(protect);

// ── GET /api/notes and POST /api/notes ───────────────────────────────────────
// router.route('/') chains multiple HTTP methods on the same URL.
// This is equivalent to:
//   router.get('/', getNotes);
//   router.post('/', createNote);
//
// GET  / → getNotes   — returns all notes for req.user, supports ?search= query
// POST / → createNote — creates a new note owned by req.user
//
// Frontend callers:
//   GET:  DashboardPage.jsx → fetchNotes()   → api.get('/api/notes')
//   POST: DashboardPage.jsx → handleCreate() → api.post('/api/notes', noteData)
router.route('/').get(getNotes).post(createNote);

// ── PUT /api/notes/:id and DELETE /api/notes/:id ─────────────────────────────
// :id is a URL parameter — it matches any value in that position.
// Example: PUT /api/notes/64a3f2b1c0d5e7a8b9c01234
//   req.params.id = "64a3f2b1c0d5e7a8b9c01234" inside the controller.
//
// PUT    /:id → updateNote — updates a specific note (ownership checked in controller)
// DELETE /:id → deleteNote — deletes a specific note (ownership checked in controller)
//
// Frontend callers:
//   PUT:    DashboardPage.jsx → handleUpdate() → api.put('/api/notes/${id}', noteData)
//   DELETE: DashboardPage.jsx → handleDelete() → api.delete('/api/notes/${id}')
router.route('/:id').put(updateNote).delete(deleteNote);

module.exports = router;
