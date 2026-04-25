// ─── frontend/src/context/AuthContext.jsx ────────────────────────────────────
// React Context: a way to share data across your entire component tree
// without manually passing props through every level ("prop drilling").
//
// This file provides auth state (who is logged in, their token) and auth
// actions (login, logout) to EVERY component in the app.
//
// USED (imported) BY:
//   src/main.jsx              → wraps the app in <AuthProvider>
//   src/App.jsx               → useAuth() to guard routes
//   src/pages/LoginPage.jsx   → useAuth() to call login()
//   src/pages/RegisterPage.jsx → useAuth() to call login()
//   src/pages/DashboardPage.jsx → useAuth() to get current user
//   src/components/Header.jsx → useAuth() to get username and call logout()
//
// IMPORTS FROM:
//   src/api/axios.js          → to verify the token on startup
// ──────────────────────────────────────────────────────────────────────────────

import { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios'; // → src/api/axios.js (pre-configured axios instance)

// Step 1: Create the context object.
// Think of it as an empty "bucket". We'll fill it with values inside AuthProvider.
// null is just the default value — it's never actually used because AuthProvider
// always provides real values.
const AuthContext = createContext(null);

// ─── AuthProvider ─────────────────────────────────────────────────────────────
// This component wraps the entire app (in main.jsx) and provides auth data
// to every child component via React Context.
//
// RENDERED IN: src/main.jsx as <AuthProvider><App /></AuthProvider>
//
// PROVIDES to any component that calls useAuth():
//   user       → { id, username, email } or null if not logged in
//   token      → the JWT string or null
//   login()    → call this after a successful login/register API response
//   logout()   → call this to sign out
//   loading    → true while the token is being verified on startup
//   isLoggedIn → boolean shortcut for !!token
export function AuthProvider({ children }) {
  // useState(() => ...) with a function is called "lazy initialization".
  // The function runs ONCE on mount — it reads from localStorage immediately,
  // so the state starts with the saved value instead of null.
  // This is why you stay logged in after a page refresh.
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    // localStorage only stores strings, so we JSON.parse to get the object back
    return saved ? JSON.parse(saved) : null;
  });

  // loading = true while we verify the token on startup.
  // Used in App.jsx to prevent showing the wrong page for a split second.
  const [loading, setLoading] = useState(true);

  // ── Token verification on startup ──────────────────────────────────────────
  // When the app first loads, we check if the saved token is still valid
  // by calling GET /api/auth/me. If the server returns 401, the token expired.
  //
  // useEffect with [] runs ONCE after the first render (like componentDidMount).
  // The axios interceptor in api/axios.js handles the 401 automatically,
  // but we also catch it here to update the loading state cleanly.
  useEffect(() => {
    const verifyToken = async () => {
      // No token saved → user is not logged in, nothing to verify
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        // GET /api/auth/me — the token is added automatically by the axios interceptor
        // Defined in: backend/routes/auth.js → backend/controllers/authController.js (getMe)
        const { data } = await api.get('/api/auth/me');
        setUser(data.user); // refresh user data from server
      } catch {
        // Token is invalid or expired → clear everything and force re-login
        logout();
      } finally {
        // Always mark loading as done, whether the token was valid or not
        setLoading(false);
      }
    };

    verifyToken();
  }, []); // empty array = run once on mount only

  // ── login() ────────────────────────────────────────────────────────────────
  // Called by LoginPage.jsx and RegisterPage.jsx after a successful API response.
  //
  // WHAT IT DOES:
  //   1. Saves the JWT to localStorage so it persists across page refreshes
  //   2. Saves the user object to localStorage (avoids an extra API call on refresh)
  //   3. Updates React state so the UI re-renders immediately
  //
  // CALLED FROM:
  //   src/pages/LoginPage.jsx   → after POST /api/auth/login
  //   src/pages/RegisterPage.jsx → after POST /api/auth/register
  const login = (newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser)); // must stringify objects
    setToken(newToken);
    setUser(newUser);
  };

  // ── logout() ───────────────────────────────────────────────────────────────
  // Clears all auth data. Can be called from two places:
  //   1. Header.jsx → when the user clicks "Sign out"
  //   2. api/axios.js → automatically when the server returns 401 (token expired)
  //
  // Setting token/user to null causes isLoggedIn to become false,
  // which triggers ProtectedRoute in App.jsx to redirect to /login.
  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  // Step 2: Provide values through the context.
  // Every component inside <AuthProvider> can read these by calling useAuth().
  // !!token converts the token string to a boolean (true if logged in, false if not)
  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading, isLoggedIn: !!token }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── useAuth() hook ───────────────────────────────────────────────────────────
// A custom hook that makes consuming the context clean and simple.
//
// USAGE in any component:
//   const { user, isLoggedIn, login, logout } = useAuth();
//
// Without this hook, you'd have to write:
//   import { useContext } from 'react';
//   import { AuthContext } from './context/AuthContext';
//   const { user } = useContext(AuthContext);
//
// CALLED FROM:
//   src/App.jsx               → checks isLoggedIn and loading
//   src/pages/LoginPage.jsx   → calls login()
//   src/pages/RegisterPage.jsx → calls login()
//   src/pages/DashboardPage.jsx → reads user.username
//   src/components/Header.jsx → reads user.username, calls logout()
export function useAuth() {
  const context = useContext(AuthContext);
  // If someone calls useAuth() outside of an <AuthProvider>, context will be null.
  // This error helps you catch that mistake during development.
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
