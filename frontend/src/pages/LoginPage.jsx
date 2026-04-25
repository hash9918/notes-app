// ─── frontend/src/pages/LoginPage.jsx ────────────────────────────────────────
// The login form. Collects email + password and sends them to the server.
// On success, saves the JWT and redirects to the dashboard.
//
// RENDERED BY: src/App.jsx (at route /login, inside <PublicRoute>)
// IMPORTS FROM:
//   src/api/axios.js          → to POST credentials to the backend
//   src/context/AuthContext.jsx → to call login() after success
//   src/pages/AuthPage.module.css → scoped CSS styles for this page
//
// API CALL: POST /api/auth/login
//   Handled by: backend/routes/auth.js → backend/controllers/authController.js (login)
// ──────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';             // → src/api/axios.js
import { useAuth } from '../context/AuthContext'; // → src/context/AuthContext.jsx
import styles from './AuthPage.module.css'; // CSS Modules: class names are scoped to this file

export default function LoginPage() {
  // ── State ───────────────────────────────────────────────────────────────────
  // formData holds both email and password in one object.
  // This pattern avoids needing two separate useState calls.
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');      // server error message to show the user
  const [loading, setLoading] = useState(false); // true while the API request is in-flight

  // login() from AuthContext saves the JWT and user to localStorage + React state
  // Defined in: src/context/AuthContext.jsx
  const { login } = useAuth();

  // useNavigate() gives us a function to change the URL programmatically
  // (without a full page reload, unlike window.location.href)
  const navigate = useNavigate();

  // ── handleChange ─────────────────────────────────────────────────────────────
  // A single handler for ALL form inputs — works because each input has a "name" attribute.
  //
  // HOW IT WORKS:
  //   e.target.name  → the input's name attribute (e.g. "email" or "password")
  //   e.target.value → what the user typed
  //   [e.target.name]: e.target.value → computed property: dynamically sets the right key
  //
  // EXAMPLE: typing in the email field calls:
  //   setFormData({ email: 'new@value.com', password: '' })
  //   (the "..." spread keeps the other fields unchanged)
  //
  // CALLED BY: onChange on each <input> below
  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(''); // clear the error message as soon as the user starts correcting their input
  };

  // ── handleSubmit ─────────────────────────────────────────────────────────────
  // Runs when the user clicks "Sign in" or presses Enter inside the form.
  //
  // WHAT IT DOES:
  //   1. Prevents the browser from doing a full page reload (default form behavior)
  //   2. Sends the credentials to the backend
  //   3. On success: saves auth data and redirects to dashboard
  //   4. On failure: shows the error message from the server
  //
  // API ENDPOINT: POST /api/auth/login
  //   Request body: { email, password }
  //   Success response: { token: "eyJ...", user: { id, username, email } }
  //   Error response: { message: "Invalid email or password" }
  //
  // The backend handler: backend/controllers/authController.js → login()
  const handleSubmit = async (e) => {
    e.preventDefault(); // stop the browser from reloading the page on form submit

    setLoading(true);
    setError('');

    try {
      // api.post() uses the pre-configured axios instance from src/api/axios.js
      // It automatically adds Content-Type: application/json and the base URL
      const { data } = await api.post('/api/auth/login', formData);

      // data.token = the JWT string  e.g. "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQi..."
      // data.user  = { id, username, email }
      //
      // login() saves these to localStorage and updates React state.
      // Defined in: src/context/AuthContext.jsx
      login(data.token, data.user);

      // Redirect to the main dashboard page
      navigate('/');
    } catch (err) {
      // err.response is the server's HTTP response (if there was one)
      // err.response.data is the JSON body, e.g. { message: "Invalid email or password" }
      // The ?. (optional chaining) handles the case where there's no response at all (network down)
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      // finally runs whether the request succeeded or failed
      setLoading(false);
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  // styles.xxx refers to CSS class names from AuthPage.module.css.
  // CSS Modules ensure these class names only apply to this component.
  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.logo}>Noted.</h1>
          <p className={styles.subtitle}>Welcome back</p>
        </div>

        {/* onSubmit fires when the user submits the form (button click or Enter key) */}
        <form onSubmit={handleSubmit} className={styles.form}>

          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input
              className="input"    // global class from index.css
              type="email"
              name="email"         // matches the key in formData — used by handleChange
              placeholder="you@example.com"
              value={formData.email}       // "controlled input" — value is always in sync with state
              onChange={handleChange}      // updates formData.email on every keystroke
              required              // browser-level validation before handleSubmit runs
              autoFocus             // puts cursor here when page loads
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <input
              className="input"
              type="password"       // browser masks the characters
              name="password"       // matches the key in formData
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
              required
            />
          </div>

          {/* Only render the error paragraph if there is an error message.
              && short-circuit: if error is empty string (falsy), nothing is rendered. */}
          {error && <p className={styles.error}>{error}</p>}

          <button
            type="submit"
            className={`btn btn-primary ${styles.submitBtn}`}
            disabled={loading} // prevent double-submitting while request is in-flight
          >
            {/* Show a spinner while loading, or the button text otherwise */}
            {loading ? <span className="spinner" /> : 'Sign in'}
          </button>
        </form>

        {/* Link from react-router-dom changes the URL without a page reload */}
        <p className={styles.switchText}>
          Don't have an account?{' '}
          <Link to="/register" className={styles.link}>Create one</Link>
        </p>
      </div>
    </div>
  );
}
