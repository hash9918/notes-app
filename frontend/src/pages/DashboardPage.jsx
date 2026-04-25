// ─── frontend/src/pages/DashboardPage.jsx ────────────────────────────────────
// The main page after login. This is the "brain" of the app —
// it owns all the notes state and passes down the right data + functions
// to each child component.
//
// RENDERED BY: src/App.jsx (at route /, inside <ProtectedRoute>)
// RENDERS:
//   src/components/Header.jsx   → top bar with search + logout
//   src/components/NoteCard.jsx → one card per note in the grid
//   src/components/NoteModal.jsx → create/edit modal (only when modalOpen = true)
//
// IMPORTS FROM:
//   src/api/axios.js            → all API calls (notes CRUD)
//   src/context/AuthContext.jsx → useAuth() to get the current user
//
// API CALLS MADE HERE:
//   GET    /api/notes           → fetchNotes() — backend/controllers/notesController.js (getNotes)
//   POST   /api/notes           → handleCreate() — backend/controllers/notesController.js (createNote)
//   PUT    /api/notes/:id       → handleUpdate() — backend/controllers/notesController.js (updateNote)
//   DELETE /api/notes/:id       → handleDelete() — backend/controllers/notesController.js (deleteNote)
// ──────────────────────────────────────────────────────────────────────────────

import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';             // → src/api/axios.js
import { useAuth } from '../context/AuthContext'; // → src/context/AuthContext.jsx
import NoteCard from '../components/NoteCard';    // → src/components/NoteCard.jsx
import NoteModal from '../components/NoteModal';  // → src/components/NoteModal.jsx
import Header from '../components/Header';        // → src/components/Header.jsx
import styles from './DashboardPage.module.css';

export default function DashboardPage() {
  // user.username is passed down to Header for the greeting
  // user comes from AuthContext, which reads it from localStorage
  const { user } = useAuth(); // → src/context/AuthContext.jsx

  // ── State ───────────────────────────────────────────────────────────────────
  const [notes, setNotes]           = useState([]);    // the full list of notes from the server
  const [loading, setLoading]       = useState(true);  // true only during the initial page load
  const [search, setSearch]         = useState('');    // current text in the search bar
  const [modalOpen, setModalOpen]   = useState(false); // whether the create/edit modal is visible
  const [editingNote, setEditingNote] = useState(null); // null = create mode, note object = edit mode

  // ── fetchNotes ───────────────────────────────────────────────────────────────
  // Loads all notes from the server. Supports an optional search term.
  //
  // useCallback memoizes the function — it only gets recreated if its
  // dependencies change. Without this, the function would be recreated on every
  // render, causing the useEffect below to re-run endlessly.
  //
  // CALLED BY:
  //   useEffect on mount (initial load)
  //   useEffect when search changes (debounced search)
  //   handleTogglePin() after toggling pin (to re-sort the list)
  //
  // API: GET /api/notes?search=<term>
  //   Backend handler: backend/controllers/notesController.js → getNotes()
  //   Returns: { notes: [...] }
  const fetchNotes = useCallback(async (searchTerm = '') => {
    try {
      // Only add the ?search= param if there's actually something to search for
      const params = searchTerm ? { search: searchTerm } : {};

      // api is the pre-configured axios instance from src/api/axios.js
      // It automatically adds the JWT Authorization header
      const { data } = await api.get('/api/notes', { params });
      setNotes(data.notes);
    } catch (err) {
      console.error('Failed to fetch notes:', err);
    } finally {
      setLoading(false); // stop the spinner whether the request succeeded or failed
    }
  }, []); // no dependencies — this function never needs to change

  // ── Initial load ─────────────────────────────────────────────────────────────
  // Run fetchNotes() once when the component first mounts.
  // [fetchNotes] as dependency array means: re-run if fetchNotes changes
  // (it's memoized with useCallback so it essentially never changes).
  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  // ── Debounced search ─────────────────────────────────────────────────────────
  // Every time the user types in the search bar, this useEffect runs.
  // Instead of firing an API call on EVERY keystroke, we wait 400ms.
  // If the user types another character before 400ms is up, we cancel
  // the previous timer and start a new one. This is called "debouncing".
  //
  // WHY DEBOUNCE: Without it, typing "react" would fire 5 API calls
  // (r, re, rea, reac, react). With debounce, it fires just 1.
  //
  // The "cleanup function" (returned from useEffect) cancels the timer
  // when the component re-renders before the 400ms is up.
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchNotes(search); // search is the current value of the search state
    }, 400); // wait 400ms after the last keystroke

    return () => clearTimeout(timer); // cleanup: cancel the previous timer
  }, [search, fetchNotes]); // re-run whenever search text changes

  // ── handleCreate ─────────────────────────────────────────────────────────────
  // Creates a new note by sending the form data to the server.
  //
  // CALLED BY: handleModalSubmit() when editingNote is null (create mode)
  //
  // API: POST /api/notes
  //   Request body: { title, content, images, color, isPinned }
  //   Response: { note: { _id, title, content, ... } }
  //   Backend handler: backend/controllers/notesController.js → createNote()
  const handleCreate = async (noteData) => {
    try {
      const { data } = await api.post('/api/notes', noteData);
      // Add the new note to the TOP of the list without refetching everything.
      // [data.note, ...prev] creates a new array with the new note first.
      setNotes((prev) => [data.note, ...prev]);
    } catch (err) {
      console.error('Failed to create note:', err);
      throw err; // rethrow so NoteModal.jsx can catch it and show an error to the user
    }
  };

  // ── handleUpdate ─────────────────────────────────────────────────────────────
  // Updates an existing note.
  //
  // CALLED BY:
  //   handleModalSubmit() — when editingNote is set (edit mode)
  //   handleTogglePin()   — to flip the isPinned field
  //
  // API: PUT /api/notes/:id
  //   Request body: fields to update (only changed ones)
  //   Response: { note: { _id, title, ... updated fields ... } }
  //   Backend handler: backend/controllers/notesController.js → updateNote()
  const handleUpdate = async (id, noteData) => {
    try {
      const { data } = await api.put(`/api/notes/${id}`, noteData);
      // Replace only the updated note in the array using .map().
      // For every note: if its _id matches, use the new version; otherwise keep the old one.
      setNotes((prev) => prev.map((n) => (n._id === id ? data.note : n)));
    } catch (err) {
      console.error('Failed to update note:', err);
      throw err;
    }
  };

  // ── handleDelete ─────────────────────────────────────────────────────────────
  // Permanently deletes a note.
  //
  // CALLED BY: NoteCard.jsx's onDelete prop
  //   (passed as: onDelete={() => handleDelete(note._id)})
  //
  // API: DELETE /api/notes/:id
  //   Backend handler: backend/controllers/notesController.js → deleteNote()
  const handleDelete = async (id) => {
    try {
      await api.delete(`/api/notes/${id}`);
      // Remove the deleted note from the array using .filter().
      // .filter() returns a new array containing every note EXCEPT the deleted one.
      setNotes((prev) => prev.filter((n) => n._id !== id));
    } catch (err) {
      console.error('Failed to delete note:', err);
    }
  };

  // ── handleTogglePin ───────────────────────────────────────────────────────────
  // Flips the isPinned value on a note.
  // After toggling, we refetch all notes so the server's sort order
  // (pinned first, then by updatedAt) is applied correctly.
  //
  // CALLED BY: NoteCard.jsx's onTogglePin prop
  //   (passed as: onTogglePin={() => handleTogglePin(note)})
  const handleTogglePin = async (note) => {
    // Only send the changed field — updateNote() ignores undefined fields
    await handleUpdate(note._id, { isPinned: !note.isPinned });
    // Refetch so the grid reorders (pinned notes float to top)
    fetchNotes(search);
  };

  // ── Modal helpers ─────────────────────────────────────────────────────────────
  // openCreateModal: called by the FAB (+) button
  // openEditModal:   called when user clicks a NoteCard
  // Both set modalOpen = true, which renders <NoteModal> in the JSX below.
  const openCreateModal = () => {
    setEditingNote(null); // null = "we are creating, not editing"
    setModalOpen(true);
  };

  const openEditModal = (note) => {
    setEditingNote(note); // the note object pre-fills the modal form
    setModalOpen(true);
  };

  // ── handleModalSubmit ────────────────────────────────────────────────────────
  // Called by NoteModal.jsx when the user clicks "Add note" or "Save".
  // Decides whether to create or update based on whether editingNote is set.
  //
  // CALLED BY: NoteModal.jsx's onSubmit prop
  //   (passed as: onSubmit={handleModalSubmit})
  const handleModalSubmit = async (noteData) => {
    if (editingNote) {
      await handleUpdate(editingNote._id, noteData); // editing an existing note
    } else {
      await handleCreate(noteData); // creating a new note
    }
    setModalOpen(false); // close the modal after saving
  };

  // ── Separate pinned vs. other notes ─────────────────────────────────────────
  // The server already sorts pinned notes first, but we split them here
  // so we can show "Pinned" and "Other notes" section headers in the UI.
  const pinnedNotes = notes.filter((n) => n.isPinned);
  const otherNotes  = notes.filter((n) => !n.isPinned);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className={styles.page}>

      {/* Header: receives search state and callback functions as props.
          Defined in: src/components/Header.jsx
          - search/onSearchChange: controlled search input
          - onNewNote: opens the create modal when the + button is clicked */}
      <Header
        search={search}
        onSearchChange={setSearch}  // Header calls this when user types in search bar
        onNewNote={openCreateModal} // Header calls this when user clicks the new-note button
      />

      <main className={styles.main}>
        {loading ? (
          // Show a spinner on first load
          <div className={styles.center}>
            <span className="spinner" />
          </div>

        ) : notes.length === 0 ? (
          // Empty state — shown when there are no notes (or no search results)
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>
              {search ? 'No notes match your search' : 'No notes yet'}
            </p>
            <p className={styles.emptySubtitle}>
              {search ? 'Try a different search term' : 'Click the + button to create your first note'}
            </p>
          </div>

        ) : (
          <>
            {/* Pinned notes section — only rendered if there are pinned notes */}
            {pinnedNotes.length > 0 && (
              <section className={styles.section}>
                <h2 className={styles.sectionLabel}>Pinned</h2>
                <div className={styles.grid}>
                  {pinnedNotes.map((note) => (
                    // key={note._id} is required by React to efficiently update the list.
                    // Each NoteCard gets the note data + callback functions.
                    // Defined in: src/components/NoteCard.jsx
                    <NoteCard
                      key={note._id}
                      note={note}
                      onEdit={() => openEditModal(note)}         // click card → open modal pre-filled
                      onDelete={() => handleDelete(note._id)}    // click delete button → remove note
                      onTogglePin={() => handleTogglePin(note)}  // click pin button → toggle pin
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Unpinned notes section */}
            {otherNotes.length > 0 && (
              <section className={styles.section}>
                {/* Only show "Other notes" label if there's also a pinned section above */}
                {pinnedNotes.length > 0 && (
                  <h2 className={styles.sectionLabel}>Other notes</h2>
                )}
                <div className={styles.grid}>
                  {otherNotes.map((note) => (
                    <NoteCard
                      key={note._id}
                      note={note}
                      onEdit={() => openEditModal(note)}
                      onDelete={() => handleDelete(note._id)}
                      onTogglePin={() => handleTogglePin(note)}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* FAB = Floating Action Button — the big "+" button in the bottom right corner.
          Clicking it calls openCreateModal() which sets editingNote=null and modalOpen=true. */}
      <button className={styles.fab} onClick={openCreateModal} title="New note">
        +
      </button>

      {/* NoteModal is only rendered when modalOpen is true.
          Defined in: src/components/NoteModal.jsx
          - note={editingNote}: if null → create mode, if note object → edit mode
          - onSubmit: called by the modal's "Save"/"Add note" button
          - onClose: called by "Cancel" button, backdrop click, or Escape key */}
      {modalOpen && (
        <NoteModal
          note={editingNote}
          onSubmit={handleModalSubmit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}
