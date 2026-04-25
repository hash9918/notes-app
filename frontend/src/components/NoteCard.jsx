// ─── frontend/src/components/NoteCard.jsx ────────────────────────────────────
// Displays a single note in the masonry grid.
// Shows: title, content preview, image thumbnails, pin/delete buttons, timestamp.
//
// RENDERED BY: src/pages/DashboardPage.jsx (rendered once per note in the list)
//   <NoteCard
//     note={note}
//     onEdit={() => openEditModal(note)}
//     onDelete={() => handleDelete(note._id)}
//     onTogglePin={() => handleTogglePin(note)}
//   />
//
// PROPS:
//   note         (object)   — the full note object from MongoDB
//                             { _id, title, content, images, color, isPinned, updatedAt }
//   onEdit       (function) — called when the card is clicked (opens edit modal)
//   onDelete     (function) — called when the delete button is clicked
//   onTogglePin  (function) — called when the pin button is clicked
//
// NO state, NO API calls — this component only displays data and fires callbacks.
// ──────────────────────────────────────────────────────────────────────────────

import styles from './NoteCard.module.css';

// Maps the color name stored in the database to a CSS variable.
// CSS variables (e.g. --note-yellow) are defined in: src/index.css
// This allows changing the color palette in one place (index.css).
const COLOR_MAP = {
  default: 'var(--note-default)',
  yellow:  'var(--note-yellow)',
  green:   'var(--note-green)',
  blue:    'var(--note-blue)',
  pink:    'var(--note-pink)',
  purple:  'var(--note-purple)',
};

// Props come from DashboardPage.jsx
export default function NoteCard({ note, onEdit, onDelete, onTogglePin }) {

  // ── Content preview ────────────────────────────────────────────────────────
  // Show a truncated version of the note content.
  // Full content is visible in the edit modal (NoteModal.jsx).
  // If content is longer than 200 characters, slice it and add "…"
  const previewContent = note.content?.length > 200
    ? note.content.slice(0, 200) + '…'
    : note.content;

  // Look up the background color for this note.
  // Fall back to default color if the stored color name isn't in the map.
  const bgColor = COLOR_MAP[note.color] || COLOR_MAP.default;

  return (
    // Clicking the card opens the edit modal.
    // onEdit is passed from DashboardPage: () => openEditModal(note)
    // The card's background color is set via inline style.
    <div
      className={styles.card}
      style={{ background: bgColor }}
      onClick={onEdit}  // → DashboardPage.jsx openEditModal()
    >
      {/* Only render the title element if there's a title.
          && short-circuit: if note.title is empty string (falsy), nothing renders. */}
      {note.title && <h3 className={styles.title}>{note.title}</h3>}

      {/* Content preview — truncated at 200 chars */}
      {previewContent && <p className={styles.content}>{previewContent}</p>}

      {/* ── Image thumbnails ───────────────────────────────────────────────────
          Images are stored as base64 data URLs in MongoDB.
          A base64 data URL looks like: "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
          The browser can use this string directly as the src of an <img> tag.

          We show a maximum of 3 thumbnails.
          If there are more, we show a "+N more" badge. */}
      {note.images?.length > 0 && (
        <div className={styles.images}>
          {/* .slice(0, 3) takes only the first 3 items from the array */}
          {note.images.slice(0, 3).map((img, i) => (
            <img
              key={i}
              src={img}                    // base64 string used directly as image source
              alt={`attachment ${i + 1}`}
              className={styles.thumbnail}
            />
          ))}
          {/* Show "+N more" only if there are more than 3 images */}
          {note.images.length > 3 && (
            <div className={styles.moreImages}>+{note.images.length - 3}</div>
          )}
        </div>
      )}

      {/* ── Action buttons ─────────────────────────────────────────────────────
          These are hidden by default and revealed on hover (via CSS in NoteCard.module.css).
          The onClick on the wrapper has e.stopPropagation() to prevent the card's
          own onClick (which opens the edit modal) from also firing when
          the user clicks a button. Without this, clicking "Delete" would
          ALSO open the edit modal. */}
      <div className={styles.actions} onClick={(e) => e.stopPropagation()}>

        {/* Pin / Unpin button.
            onTogglePin is passed from DashboardPage: () => handleTogglePin(note)
            The SVG fill changes based on whether the note is currently pinned. */}
        <button
          className={`${styles.actionBtn} ${note.isPinned ? styles.pinned : ''}`}
          onClick={onTogglePin}  // → DashboardPage.jsx handleTogglePin()
          title={note.isPinned ? 'Unpin' : 'Pin'}
        >
          {/* Star/pin SVG icon: filled when pinned, outlined when not */}
          <svg
            width="14" height="14" viewBox="0 0 24 24"
            fill={note.isPinned ? 'currentColor' : 'none'}
            stroke="currentColor" strokeWidth="2"
          >
            <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z"/>
          </svg>
        </button>

        {/* Delete button.
            onDelete is passed from DashboardPage: () => handleDelete(note._id) */}
        <button
          className={`${styles.actionBtn} ${styles.deleteBtn}`}
          onClick={onDelete}  // → DashboardPage.jsx handleDelete()
          title="Delete"
        >
          {/* Trash can SVG icon */}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6"/>
            <path d="M19 6l-1 14H6L5 6"/>
            <path d="M10 11v6M14 11v6"/>
            <path d="M9 6V4h6v2"/>
          </svg>
        </button>
      </div>

      {/* Last updated timestamp shown at the bottom of the card.
          note.updatedAt comes from MongoDB's timestamps: true setting in Note.js.
          toLocaleDateString formats it as "Mar 17" instead of the raw ISO string. */}
      <p className={styles.date}>
        {new Date(note.updatedAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })}
      </p>
    </div>
  );
}
