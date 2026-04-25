// ─── frontend/src/pages/RegisterPage.jsx ─────────────────────────────────────
// The registration form. Nearly identical to LoginPage but adds a username field.
// On success, the server returns a JWT and we log the user in immediately.
//
// RENDERED BY: src/App.jsx (at route /register, inside <PublicRoute>)
// IMPORTS FROM:
//   src/api/axios.js          → to POST registration data to the backend
//   src/context/AuthContext.jsx → to call login() after success
//   src/pages/AuthPage.module.css → shared CSS styles (same file as LoginPage)
//
// API CALL: POST /api/auth/register
//   Handled by: backend/routes/auth.js → backend/controllers/authController.js (register)
// ──────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios';             // → src/api/axios.js
import { useAuth } from '../context/AuthContext'; // → src/context/AuthContext.jsx
import styles from './AuthPage.module.css'; // shared styles with LoginPage

export default function RegisterPage() {
  // formData holds all three fields in one object.
  // The pattern is the same as LoginPage — see LoginPage.jsx for a detailed explanation.
  const [formData, setFormData] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth(); // → src/context/AuthContext.jsx
  const navigate = useNavigate();

  // ── handleChange ─────────────────────────────────────────────────────────────
  // One handler for all three inputs.
  // Uses [e.target.name] to dynamically update the correct field in formData.
  // See LoginPage.jsx handleChange for a detailed explanation.
  //
  // CALLED BY: onChange on each <input> below
  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(''); // clear error when user starts retyping
  };

  // ── handleSubmit ─────────────────────────────────────────────────────────────
  // Sends registration data to the server. On success, logs the user in immediately.
  //
  // KEY DIFFERENCE FROM LOGIN:
  //   The server uses express-validator (in backend/routes/auth.js) to validate
  //   the input before it reaches the controller. If validation fails, the server
  //   responds with: { errors: [{ msg: "Username must be at least 2 characters", ... }] }
  //   We handle that differently from single-message errors.
  //
  // API ENDPOINT: POST /api/auth/register
  //   Request body: { username, email, password }
  //   Success response: { token: "eyJ...", user: { id, username, email } }
  //   Validation error response: { errors: [{ msg: "...", path: "username", ... }] }
  //   Other error response: { message: "Email already in use" }
  //
  // The backend handler: backend/controllers/authController.js → register()
  const handleSubmit = async (e) => {
    e.preventDefault(); // prevent page reload
    setLoading(true);
    setError('');

    try {
      // POST /api/auth/register with the form data
      const { data } = await api.post('/api/auth/register', formData);

      // Registration succeeded — the server auto-issues a JWT so we can log in immediately.
      // No need to redirect to /login first.
      // login() is defined in: src/context/AuthContext.jsx
      login(data.token, data.user);
      navigate('/'); // go straight to the dashboard
    } catch (err) {
      // The server may return EITHER:
      //   a) errors array (from express-validator): { errors: [{ msg: "..." }] }
      //   b) a single message: { message: "Email already in use" }
      const serverErrors = err.response?.data?.errors;
      if (serverErrors && serverErrors.length > 0) {
        // Show only the first validation error to keep the UI clean
        setError(serverErrors[0].msg);
      } else {
        setError(err.response?.data?.message || 'Registration failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.logo}>Noted.</h1>
          <p className={styles.subtitle}>Create your account</p>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>

          {/* Username field — not in LoginPage */}
          <div className={styles.field}>
            <label className={styles.label}>Username</label>
            <input
              className="input"
              type="text"
              name="username"        // key used by handleChange to update formData.username
              placeholder="Your name"
              value={formData.username}
              onChange={handleChange}
              required
              autoFocus
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Email</label>
            <input
              className="input"
              type="email"
              name="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label}>Password</label>
            <input
              className="input"
              type="password"
              name="password"
              placeholder="At least 6 characters"
              value={formData.password}
              onChange={handleChange}
              required
              minLength={6}  // browser-level check: must be 6+ chars before submitting
            />
          </div>

          {error && <p className={styles.error}>{error}</p>}

          <button
            type="submit"
            className={`btn btn-primary ${styles.submitBtn}`}
            disabled={loading}
          >
            {loading ? <span className="spinner" /> : 'Create account'}
          </button>
        </form>

        <p className={styles.switchText}>
          Already have an account?{' '}
          <Link to="/login" className={styles.link}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
