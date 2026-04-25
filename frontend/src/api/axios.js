// ─── frontend/src/api/axios.js ────────────────────────────────────────────────
// Creates a pre-configured axios instance used for ALL API calls in this app.
//
// WHY NOT USE fetch() OR PLAIN axios?
//   - Plain fetch() requires manually adding 'Content-Type' and auth headers every time.
//   - Plain axios has no base URL, so you'd repeat 'http://...' everywhere.
//   - This custom instance auto-injects the JWT token on every request,
//     and auto-logs out on 401 errors. You never have to think about it.
//
// IMPORTED BY (every file that talks to the server uses this):
//   src/context/AuthContext.jsx   → GET /api/auth/me (token verification)
//   src/pages/LoginPage.jsx       → POST /api/auth/login
//   src/pages/RegisterPage.jsx    → POST /api/auth/register
//   src/pages/DashboardPage.jsx   → GET/POST/PUT/DELETE /api/notes
// ──────────────────────────────────────────────────────────────────────────────

import axios from 'axios';

// axios.create() returns a new axios instance with custom defaults.
// All requests made through this instance inherit these defaults.
const api = axios.create({
  // baseURL is prepended to every request URL.
  //
  // In DEVELOPMENT:
  //   VITE_API_URL is not set → baseURL = ''
  //   Vite's dev server (vite.config.js) proxies /api/* → http://localhost:5000
  //   So api.get('/api/notes') hits http://localhost:5000/api/notes
  //
  // In PRODUCTION (e.g. deployed on Vercel):
  //   VITE_API_URL = 'https://your-api.onrender.com'
  //   So api.get('/api/notes') hits https://your-api.onrender.com/api/notes
  baseURL: import.meta.env.VITE_API_URL || '',
});

// ─── Request Interceptor ──────────────────────────────────────────────────────
// Interceptors are functions that run automatically before/after every request.
//
// This one runs BEFORE every outgoing request.
// It reads the JWT from localStorage and attaches it to the Authorization header.
//
// WHY IN AN INTERCEPTOR?
//   Without this, every file would need to write:
//     headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
//   The interceptor does this automatically so you never forget.
//
// The backend reads this header in: backend/middleware/auth.js
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    // Standard format: "Bearer <token>"
    // The word "Bearer" is an HTTP convention for JWT authentication.
    // backend/middleware/auth.js does: authHeader.split(' ')[1] to extract the token part.
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config; // MUST return config or the request won't be sent
});

// ─── Response Interceptor ─────────────────────────────────────────────────────
// This runs AFTER every response comes back from the server.
// It has two handler functions: one for success, one for error.
//
// The error handler checks for 401 (Unauthorized) responses.
// 401 means: "your token is missing, invalid, or expired".
// When this happens, we clear the stored credentials and force re-login.
//
// This handles the case where a user's session expires while they're
// using the app — they'll be redirected to /login automatically.
api.interceptors.response.use(
  // Success handler: just pass the response through unchanged
  (response) => response,

  // Error handler: check if it's an auth failure
  (error) => {
    if (error.response?.status === 401) {
      // The ?. is "optional chaining" — safely access .status even if .response is undefined
      // (e.g. if the request failed due to a network error, .response would be undefined)

      // Clear all auth data from localStorage
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Hard-redirect to the login page.
      // We use window.location instead of React Router's navigate() because
      // this file is outside of any React component and can't use hooks.
      window.location.href = '/login';
    }

    // Re-throw the error so the calling code (e.g. LoginPage) can also handle it
    return Promise.reject(error);
  }
);

export default api;
