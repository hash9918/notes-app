// ─── frontend/src/components/NoteModal.jsx ───────────────────────────────────
// Modal dialog for creating or editing a note.
// Contains: title input, content textarea, image upload, color picker, pin toggle.
//
// RENDERED BY: src/pages/DashboardPage.jsx
//   {modalOpen && (
//     <NoteModal note={editingNote} onSubmit={handleModalSubmit} onClose={...} />
//   )}
//
// PROPS:
//   note     (object | null) — if null, modal is in "create" mode (empty form)
//                              if an object, modal is in "edit" mode (pre-filled form)
//   onSubmit (function)      — called with the form data when user clicks Save/Add note
//                              goes to: DashboardPage.jsx → handleModalSubmit()
//   onClose  (function)      — called when user cancels or clicks outside
//                              goes to: DashboardPage.jsx → setModalOpen(false)
//
// This component manages its own local form state.
// It does NOT call the API directly — it passes data up to DashboardPage via onSubmit().
// ──────────────────────────────────────────────────────────────────────────────

import { useState, useRef, useEffect } from 'react';
import styles from './NoteModal.module.css';

// Available color options for the note card.
// The "name" matches the keys in COLOR_MAP inside NoteCard.jsx,
// and the values stored in the MongoDB "color" field (backend/models/Note.js).
const COLORS = [
  { name: 'default', label: 'Default' },
  { name: 'yellow',  label: 'Yellow' },
  { name: 'green',   label: 'Green' },
  { name: 'blue',    label: 'Blue' },
  { name: 'pink',    label: 'Pink' },
  { name: 'purple',  label: 'Purple' },
];

// Props received from DashboardPage.jsx
export default function NoteModal({ note, onSubmit, onClose }) {

  // ── Form state ───────────────────────────────────────────────────────────────
  // Pre-fill with existing note data in edit mode (note is not null),
  // or start with empty values in create mode (note is null).
  // note?.title means: if note is null/undefined, return undefined (don't crash).
  // The || '' / || [] provides fallback values.
  const [title,     setTitle]     = useState(note?.title    || '');
  const [content,   setContent]   = useState(note?.content  || '');
  const [images,    setImages]    = useState(note?.images   || []);  // array of base64 strings
  const [color,     setColor]     = useState(note?.color    || 'default');
  const [isPinned,  setIsPinned]  = useState(note?.isPinned || false);
  const [error,     setError]     = useState('');
  const [loading,   setLoading]   = useState(false);

  // useRef creates a reference to the hidden file input element.
  // This lets us call fileInputRef.current.click() to open the file picker
  // when the user clicks our custom image button (instead of the ugly default input).
  const fileInputRef = useRef(null);

  // ── Escape key to close ──────────────────────────────────────────────────────
  // Listen for the Escape key globally while the modal is open.
  // The cleanup function (returned from useEffect) removes the listener
  // when the modal closes (component unmounts), preventing memory leaks.
  //
  // onClose is defined in DashboardPage.jsx: () => setModalOpen(false)
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey); // cleanup on unmount
  }, [onClose]);

  // ── handleImageUpload ────────────────────────────────────────────────────────
  // Converts uploaded image files to base64 strings so they can be stored in MongoDB.
  //
  // CALLED BY: the hidden <input type="file"> element's onChange event
  //
  // HOW FILE → BASE64 CONVERSION WORKS:
  //   1. User picks a file → browser gives us a File object
  //   2. We create a FileReader (browser built-in API)
  //   3. reader.readAsDataURL(file) starts the async conversion
  //   4. When done, reader.onloadend fires with reader.result
  //   5. reader.result is now: "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
  //   6. We add this string to the images array in state
  //   7. This string can be used directly as <img src={...}>
  //   8. Later, it's sent to the server as part of the note body
  //      and stored in MongoDB (backend/models/Note.js → images field)
  const handleImageUpload = (e) => {
    const files = Array.from(e.target.files); // FileList → regular array

    files.forEach((file) => {
      // Reject non-image files (e.g. PDF, video)
      if (!file.type.startsWith('image/')) {
        setError('Only image files are allowed');
        return; // skip this file, continue with next
      }

      // Reject files over 2 MB (2 * 1024 * 1024 bytes).
      // Note: after base64 encoding, the string will be ~33% larger.
      // The server enforces a 10 MB total limit in notesController.js.
      if (file.size > 2 * 1024 * 1024) {
        setError('Each image must be under 2 MB');
        return;
      }

      // FileReader is an asynchronous browser API for reading files.
      const reader = new FileReader();

      // This callback fires when the file has finished being read.
      reader.onloadend = () => {
        // reader.result contains the full base64 data URL string
        setImages((prev) => [...prev, reader.result]);
        setError(''); // clear any previous error
      };

      reader.onerror = () => setError('Failed to read image file');

      // This starts the actual read. "readAsDataURL" means: read as base64.
      // When complete, onloadend fires above.
      reader.readAsDataURL(file);
    });

    // Reset the file input value so the user can pick the same file again later
    e.target.value = '';
  };

  // ── removeImage ────────────────────────────────────────────────────────────
  // Removes an image from the list by its index.
  //
  // CALLED BY: the ✕ button on each image preview
  //
  // .filter((_, i) => i !== index) keeps all items EXCEPT the one at `index`.
  // The _ is the item value (unused here), i is the index.
  const removeImage = (index) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  // ── handleSubmit ─────────────────────────────────────────────────────────────
  // Validates the form and passes the data up to DashboardPage via onSubmit().
  //
  // CALLED BY: the "Add note" / "Save" button's onClick
  //
  // onSubmit is passed from DashboardPage: handleModalSubmit()
  // which calls either handleCreate() or handleUpdate() depending on edit mode.
  const handleSubmit = async () => {
    // Require at least ONE of: title, content, or an image
    if (!title.trim() && !content.trim() && images.length === 0) {
      setError('Add a title, some content, or an image');
      return; // stop here, don't call onSubmit
    }

    setLoading(true);
    setError('');

    try {
      // Pass the complete form data up to DashboardPage.
      // DashboardPage.jsx → handleModalSubmit() → handleCreate() or handleUpdate()
      // which then calls the backend API.
      await onSubmit({ title, content, images, color, isPinned });
      // onSubmit closing the modal is handled by DashboardPage (setModalOpen(false))
    } catch {
      setError('Failed to save note. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    // The backdrop is the dark overlay behind the modal.
    // Clicking it calls onClose() to close the modal.
    <div className={styles.backdrop} onClick={onClose}>

      {/* The modal panel itself.
          e.stopPropagation() prevents clicks inside the modal from
          bubbling up to the backdrop (which would close the modal). */}
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title input */}
        <input
          className={styles.titleInput}
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus // cursor lands here when the modal opens
        />

        {/* Content textarea */}
        <textarea
          className={styles.contentArea}
          placeholder="Take a note…"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={6}
        />

        {/* Image previews — shown for each base64 image in the images array */}
        {images.length > 0 && (
          <div className={styles.imagePreviews}>
            {images.map((img, i) => (
              <div key={i} className={styles.previewWrapper}>
                {/* base64 string used directly as src — browser renders it as an image */}
                <img src={img} alt={`upload ${i + 1}`} className={styles.previewImg} />

                {/* Remove button — calls removeImage(i) to splice this image out */}
                <button
                  className={styles.removeImg}
                  onClick={() => removeImage(i)}
                  title="Remove image"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Show error message if validation failed or submit failed */}
        {error && <p className={styles.error}>{error}</p>}

        {/* ── Toolbar ───────────────────────────────────────────────────────── */}
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>

            {/* Hidden file input — triggered programmatically by the button below.
                We hide the default browser input because it's ugly.
                ref={fileInputRef} lets us call fileInputRef.current.click()
                to open the OS file picker when the user clicks our custom button. */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*" // only show image files in the picker
              multiple          // allow picking multiple files at once
              onChange={handleImageUpload} // → handleImageUpload() above
              style={{ display: 'none' }}
            />

            {/* Custom image upload button — clicking it triggers the hidden input */}
            <button
              className={styles.toolBtn}
              onClick={() => fileInputRef.current?.click()} // programmatically open file picker
              title="Add image"
            >
              {/* Image/photo SVG icon */}
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <rect x="3" y="3" width="18" height="18" rx="2"/>
                <circle cx="8.5" cy="8.5" r="1.5"/>
                <polyline points="21 15 16 10 5 21"/>
              </svg>
            </button>

            {/* Pin toggle button — flips isPinned state.
                The SVG is filled when pinned, outlined when not. */}
            <button
              className={`${styles.toolBtn} ${isPinned ? styles.active : ''}`}
              onClick={() => setIsPinned(!isPinned)}
              title={isPinned ? 'Unpin' : 'Pin note'}
            >
              <svg
                width="15" height="15" viewBox="0 0 24 24"
                fill={isPinned ? 'currentColor' : 'none'}
                stroke="currentColor" strokeWidth="2"
              >
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/>
              </svg>
            </button>

            {/* Color picker — renders one circle button per color.
                Clicking a circle sets the color state.
                CSS class styles[`color_${c.name}`] → e.g. styles.color_yellow
                gives each dot its color (defined in NoteModal.module.css).
                The active dot gets an extra ring via styles.colorActive. */}
            <div className={styles.colorPicker}>
              {COLORS.map((c) => (
                <button
                  key={c.name}
                  className={`
                    ${styles.colorDot}
                    ${styles[`color_${c.name}`]}
                    ${color === c.name ? styles.colorActive : ''}
                  `}
                  onClick={() => setColor(c.name)}
                  title={c.label}
                />
              ))}
            </div>
          </div>

          {/* Right side of toolbar: Cancel and Save/Add buttons */}
          <div className={styles.toolbarRight}>
            {/* Cancel → calls onClose, which is setModalOpen(false) in DashboardPage */}
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>

            {/* Submit → calls handleSubmit() which validates then calls onSubmit() */}
            <button
              className="btn btn-primary"
              onClick={handleSubmit}
              disabled={loading}
            >
              {/* Show spinner while saving, or the label depending on create/edit mode */}
              {loading ? <span className="spinner" /> : (note ? 'Save' : 'Add note')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
