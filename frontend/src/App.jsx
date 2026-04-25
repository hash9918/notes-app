// ─── frontend/src/App.jsx ─────────────────────────────────────────────────────
// Defines every URL route in the app.
// React Router reads the current browser URL and renders the matching component.
//
// CALLED FROM: src/main.jsx  (rendered as <App />)
// IMPORTS FROM:
//   src/context/AuthContext.jsx  → useAuth() to check login state
//   src/pages/LoginPage.jsx
//   src/pages/RegisterPage.jsx
//   src/pages/DashboardPage.jsx
//
// ROUTE MAP:
//   /login     → LoginPage    (public only — logged-in users get redirected away)
//   /register  → RegisterPage (public only)
//   /          → DashboardPage (protected — logged-out users get redirected to /login)
//   anything else → redirect to /
// ──────────────────────────────────────────────────────────────────────────────

import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';   // → src/context/AuthContext.jsx
import LoginPage from './pages/LoginPage';         // → src/pages/LoginPage.jsx
import RegisterPage from './pages/RegisterPage';   // → src/pages/RegisterPage.jsx
import DashboardPage from './pages/DashboardPage'; // → src/pages/DashboardPage.jsx

// ─── ProtectedRoute ───────────────────────────────────────────────────────────
// A "guard" component. Wrap any page that requires the user to be logged in.
//
// HOW IT WORKS:
//   1. Gets auth state from AuthContext
//   2. While token is being verified on startup → show nothing (avoid flicker)
//   3. If not logged in → redirect to /login
//   4. If logged in → render the child page normally
//
// USED IN this file for: DashboardPage
function ProtectedRoute({ children }) {
  // useAuth() reads from AuthContext.jsx — provides { isLoggedIn, loading, ... }
  const { isLoggedIn, loading } = useAuth();

  // loading = true while AuthContext is verifying the saved JWT token on startup.
  // Returning null prevents a flash where the user briefly sees the login page
  // even though they ARE logged in (the check just hasn't finished yet).
  if (loading) return null;

  // Not logged in → redirect to the login page.
  // "replace" means this redirect replaces the current history entry,
  // so clicking "back" in the browser won't loop back here.
  if (!isLoggedIn) return <Navigate to="/login" replace />;

  // Logged in → render whatever page was passed as children
  return children;
}

// ─── PublicRoute ──────────────────────────────────────────────────────────────
// The opposite guard. Redirect already-logged-in users away from auth pages.
// Example: if you're logged in and navigate to /login, you go to / instead.
//
// USED IN this file for: LoginPage, RegisterPage
function PublicRoute({ children }) {
  const { isLoggedIn, loading } = useAuth();
  if (loading) return null;

  // Already logged in → send them to the dashboard
  if (isLoggedIn) return <Navigate to="/" replace />;

  // Not logged in → show the auth page (login or register)
  return children;
}

// ─── App ──────────────────────────────────────────────────────────────────────
// The root component. Returns a routing tree.
// <Routes> looks at the current URL and renders the first <Route> that matches.
export default function App() {
  return (
    <Routes>
      {/* /login → show LoginPage, but only if the user is NOT logged in */}
      <Route
        path="/login"
        element={
          <PublicRoute>
            <LoginPage />   {/* → src/pages/LoginPage.jsx */}
          </PublicRoute>
        }
      />

      {/* /register → show RegisterPage, but only if the user is NOT logged in */}
      <Route
        path="/register"
        element={
          <PublicRoute>
            <RegisterPage /> {/* → src/pages/RegisterPage.jsx */}
          </PublicRoute>
        }
      />

      {/* / → show DashboardPage, but only if the user IS logged in */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <DashboardPage /> {/* → src/pages/DashboardPage.jsx */}
          </ProtectedRoute>
        }
      />

      {/* Any unknown URL → redirect to home.
          This is the "catch-all" fallback. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
