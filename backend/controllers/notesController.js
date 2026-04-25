// ─── backend/controllers/notesController.js ──────────────────────────────────
// All the logic for creating, reading, updating, and deleting notes (CRUD).
//
// CALLED FROM: backend/routes/notes.js
//   GET    /api/notes      → getNotes()
//   POST   /api/notes      → createNote()
//   PUT    /api/notes/:id  → updateNote()
//   DELETE /api/notes/:id  → deleteNote()
//
// IMPORTANT: Every function here runs AFTER backend/middleware/auth.js.
//   This means req.user is ALWAYS set when these run.
//   req.user._id is used throughout to ensure users only access their own notes.
//
// IMPORTS FROM:
//   backend/models/Note.js → to query and modify the "notes" collection
//
// CALLED FROM (frontend):
//   frontend/src/pages/DashboardPage.jsx
//     fetchNotes()    → GET  /api/notes
//     handleCreate()  → POST /api/notes
//     handleUpdate()  → PUT  /api/notes/:id
//     handleDelete()  → DELETE /api/notes/:id
// ──────────────────────────────────────────────────────────────────────────────

const Note = require('../models/Note'); // → backend/models/Note.js

// ─── getNotes ─────────────────────────────────────────────────────────────────
// GET /api/notes
// Returns all notes belonging to the logged-in user.
// Supports an optional ?search= query parameter for text search.
//
// QUERY PARAMS (optional):
//   ?search=groceries → returns notes where title or content contains "groceries"
//
// SUCCESS RESPONSE:
//   { notes: [ { _id, title, content, images, color, isPinned, updatedAt, ... } ] }
//
// Frontend caller: DashboardPage.jsx → fetchNotes()
//   api.get('/api/notes', { params: { search: searchTerm } })
exports.getNotes = async (req, res) => {
  try {
    const { search } = req.query; // e.g. ?search=groceries → search = "groceries"

    // Build the MongoDB query filter.
    // Always start with userId: req.user._id — a user must NEVER see another user's notes.
    // req.user._id was set by the protect middleware in: backend/middleware/auth.js
    const filter = { userId: req.user._id };

    // If a search term was provided, extend the filter with a text match.
    // MongoDB's $or operator means: match if EITHER condition is true.
    // $regex does "contains" matching (like SQL's LIKE '%term%').
    // $options: 'i' makes the search case-insensitive ("React" matches "react").
    if (search && search.trim()) {
      filter.$or = [
        { title:   { $regex: search, $options: 'i' } }, // title contains search term
        { content: { $regex: search, $options: 'i' } }, // content contains search term
      ];
    }

    // Find matching notes and sort them:
    //   isPinned: -1  → true (1) comes before false (0) when sorted descending
    //                   so pinned notes appear at the top
    //   updatedAt: -1 → most recently edited notes come first
    //
    // The compound index on { userId, updatedAt } in Note.js speeds up this query.
    const notes = await Note.find(filter).sort({ isPinned: -1, updatedAt: -1 });

    res.json({ notes });
  } catch (err) {
    console.error('Get notes error:', err);
    res.status(500).json({ message: 'Failed to fetch notes' });
  }
};

// ─── createNote ───────────────────────────────────────────────────────────────
// POST /api/notes
// Creates a new note owned by the logged-in user.
//
// REQUEST BODY (from NoteModal.jsx via DashboardPage.jsx → handleCreate()):
//   {
//     title:    "Shopping list",
//     content:  "Eggs, milk, bread",
//     images:   ["data:image/jpeg;base64,..."],  ← base64 strings from FileReader
//     color:    "yellow",
//     isPinned: false
//   }
//
// SUCCESS RESPONSE (201 Created):
//   { note: { _id, userId, title, content, images, color, isPinned, createdAt, updatedAt } }
exports.createNote = async (req, res) => {
  try {
    const { title, content, images, color, isPinned } = req.body;

    // ── Image size validation ───────────────────────────────────────────────
    // MongoDB has a hard 16 MB limit per document.
    // We calculate the total byte size of all base64 image strings.
    // (A base64 string's length in characters ≈ its byte size)
    // If the total exceeds 10 MB, reject the request before it reaches the DB.
    if (images && images.length > 0) {
      const totalSize = images.reduce((sum, img) => sum + img.length, 0);
      const totalMB   = totalSize / (1024 * 1024);
      if (totalMB > 10) {
        return res.status(400).json({ message: 'Images too large. Keep total under 10 MB.' });
      }
    }

    // Create the note in MongoDB.
    // userId is taken from req.user._id (set by the auth middleware).
    // The user never sends their userId — we read it from the verified JWT.
    // This prevents a user from creating notes on behalf of someone else.
    const note = await Note.create({
      userId:   req.user._id,         // from the JWT, verified by middleware/auth.js
      title:    title    || '',
      content:  content  || '',
      images:   images   || [],
      color:    color    || 'default',
      isPinned: isPinned || false,
    });

    res.status(201).json({ note }); // 201 = Created
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ message: 'Failed to create note' });
  }
};

// ─── updateNote ───────────────────────────────────────────────────────────────
// PUT /api/notes/:id
// Updates any combination of fields on an existing note.
// Only the owner of the note can update it.
//
// URL PARAM:
//   :id → the MongoDB _id of the note to update (e.g. 64a3f2b1c0d5e7a8b9c01234)
//   Accessible as req.params.id inside this function.
//
// REQUEST BODY:
//   Only the fields you want to change (others stay as-is).
//   e.g. { isPinned: true } to just pin a note
//        { title: "New title", content: "New content" } to edit text
//
// SUCCESS RESPONSE:
//   { note: { ...updated note } }
//
// Frontend callers (in DashboardPage.jsx):
//   handleUpdate() → api.put('/api/notes/${id}', noteData)  ← edit note in modal
//   handleTogglePin() → api.put('/api/notes/${id}', { isPinned: !note.isPinned })
exports.updateNote = async (req, res) => {
  try {
    const { title, content, images, color, isPinned } = req.body;

    // Find the note by BOTH _id AND userId.
    // This is the ownership check — if someone knows another user's note _id,
    // they still can't update it because their userId won't match.
    // If the note doesn't exist, or belongs to someone else, this returns null.
    const note = await Note.findOne({
      _id:    req.params.id, // the :id from the URL
      userId: req.user._id,  // from the JWT — only the owner can edit
    });

    if (!note) {
      // Return 404 whether the note doesn't exist OR belongs to someone else.
      // We don't reveal which case it is (no information leakage).
      return res.status(404).json({ message: 'Note not found' });
    }

    // Update only the fields that were actually sent in the request body.
    // If a field is undefined (not sent), we skip it — the existing value stays.
    // This allows partial updates: { isPinned: true } won't clear the title.
    if (title     !== undefined) note.title     = title;
    if (content   !== undefined) note.content   = content;
    if (images    !== undefined) note.images    = images;
    if (color     !== undefined) note.color     = color;
    if (isPinned  !== undefined) note.isPinned  = isPinned;

    // .save() writes the changes to MongoDB and triggers the timestamps update.
    // updatedAt gets set to the current time — this affects sort order in getNotes().
    await note.save();

    res.json({ note }); // return the updated note
  } catch (err) {
    console.error('Update note error:', err);
    res.status(500).json({ message: 'Failed to update note' });
  }
};

// ─── deleteNote ───────────────────────────────────────────────────────────────
// DELETE /api/notes/:id
// Permanently deletes a note. Only the owner can delete it.
//
// URL PARAM:
//   :id → the MongoDB _id of the note to delete
//
// SUCCESS RESPONSE:
//   { message: "Note deleted successfully" }
//
// Frontend caller (in DashboardPage.jsx):
//   handleDelete() → api.delete('/api/notes/${id}')
exports.deleteNote = async (req, res) => {
  try {
    // findOneAndDelete() is a single atomic operation that:
    //   1. Finds a document matching the filter
    //   2. Deletes it
    //   3. Returns the deleted document (or null if not found)
    //
    // The { _id, userId } filter is the ownership check — same principle as updateNote.
    // If the note doesn't exist OR belongs to a different user, result is null.
    const note = await Note.findOneAndDelete({
      _id:    req.params.id,
      userId: req.user._id,  // ensures only the owner can delete
    });

    if (!note) {
      return res.status(404).json({ message: 'Note not found' });
    }

    res.json({ message: 'Note deleted successfully' });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ message: 'Failed to delete note' });
  }
};
