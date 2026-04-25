// ─── frontend/src/components/Header.jsx ──────────────────────────────────────
// The sticky top navigation bar. Shows the app logo, search input,
// the logged-in user's name, and a sign-out button.
//
// This is a "presentational" / "dumb" component — it has NO state of its own.
// All values come from props (passed by DashboardPage) or from AuthContext.
//
// RENDERED BY: src/pages/DashboardPage.jsx
//   <Header search={search} onSearchChange={setSearch} onNewNote={openCreateModal} />
//
// IMPORTS FROM:
//   src/context/AuthContext.jsx → useAuth() to get username and the logout() function
//
// PROPS:
//   search         (string)   — the current search query (controlled by DashboardPage)
//   onSearchChange (function) — called when the user types in the search bar
//   onNewNote      (function) — called when the user clicks the new-note button (unused here,
//                               currently triggered by the FAB in DashboardPage directly)
// ──────────────────────────────────────────────────────────────────────────────

import { useAuth } from '../context/AuthContext'; // → src/context/AuthContext.jsx
import { useNavigate } from 'react-router-dom';
import styles from './Header.module.css';

// Props received from DashboardPage.jsx
export default function Header({ search, onSearchChange, onNewNote }) {
  // user.username → displayed as a greeting in the top-right
  // logout()      → clears auth state and localStorage
  // Both come from AuthContext.jsx
  const { user, logout } = useAuth();

  // useNavigate lets us programmatically redirect the user to a different URL
  const navigate = useNavigate();

  // ── handleLogout ──────────────────────────────────────────────────────────────
  // Called when the user clicks "Sign out".
  //
  // WHAT IT DOES:
  //   1. logout() — clears JWT from localStorage and resets React auth state
  //      (defined in src/context/AuthContext.jsx)
  //   2. navigate('/login') — redirects to the login page
  //      After logout(), isLoggedIn becomes false, so ProtectedRoute in App.jsx
  //      would redirect anyway — but we navigate explicitly for speed.
  const handleLogout = () => {
    logout();            // defined in: src/context/AuthContext.jsx
    navigate('/login');  // redirect to /login
  };

  return (
    <header className={styles.header}>
      <div className={styles.inner}>

        {/* App logo — static, no interaction */}
        <span className={styles.logo}>Noted.</span>

        {/* ── Search bar ──────────────────────────────────────────────────────
            This is a "controlled input" — its value is always whatever
            the `search` state in DashboardPage.jsx says it is.
            When the user types, onSearchChange() updates that state,
            which re-renders this component with the new value.

            The flow:
              User types → onChange fires → onSearchChange(value) →
              DashboardPage sets search state → re-render → input shows new value

            The debounced API call happens in DashboardPage's useEffect,
            not here. This component just shows the input. */}
        <div className={styles.searchWrapper}>
          {/* SVG magnifying glass icon — purely decorative */}
          <svg className={styles.searchIcon} viewBox="0 0 20 20" fill="none">
            <circle cx="9" cy="9" r="6" stroke="currentColor" strokeWidth="1.5"/>
            <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>

          <input
            className={styles.searchInput}
            type="text"
            placeholder="Search notes..."
            value={search}                              // controlled: always reflects DashboardPage's `search` state
            onChange={(e) => onSearchChange(e.target.value)} // pass the typed value up to DashboardPage
          />

          {/* Clear button — only visible when there is text in the search bar.
              Clicking it clears the search by calling onSearchChange('') */}
          {search && (
            <button className={styles.clearBtn} onClick={() => onSearchChange('')}>
              ✕
            </button>
          )}
        </div>

        {/* Right side: username + sign out button */}
        <div className={styles.right}>
          {/* user?.username — the ?. is "optional chaining":
              safe access even if user is null (e.g. briefly during initial load) */}
          <span className={styles.username}>{user?.username}</span>

          <button
            className={`btn btn-ghost ${styles.logoutBtn}`}
            onClick={handleLogout} // defined above in this file
          >
            Sign out
          </button>
        </div>

      </div>
    </header>
  );
}
