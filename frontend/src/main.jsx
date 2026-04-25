// ─── frontend/src/main.jsx ────────────────────────────────────────────────────
// THE VERY FIRST FILE React runs. It mounts your entire app into the HTML page.
//
// HOW IT CONNECTS:
//   index.html has: <div id="root"></div>
//   This file finds that div and renders the React app inside it.
//
// WHAT WRAPS WHAT (outermost → innermost):
//   BrowserRouter          → enables URL-based navigation (React Router)
//     AuthProvider         → makes login/logout state available everywhere (AuthContext.jsx)
//       App                → defines which page to show based on the URL (App.jsx)
// ──────────────────────────────────────────────────────────────────────────────

import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';                           // → src/App.jsx
import { AuthProvider } from './context/AuthContext'; // → src/context/AuthContext.jsx
import './index.css';                              // → global styles used across all components

// ReactDOM.createRoot() is the React 18 way to start the app.
// It finds the <div id="root"> in public/index.html and takes it over.
ReactDOM.createRoot(document.getElementById('root')).render(
  // React.StrictMode runs extra checks during development only.
  // It intentionally double-invokes some functions to catch bugs early.
  // It has no effect in production builds.
  <React.StrictMode>
    {/* BrowserRouter enables client-side routing.
        Without this, <Link> and <Navigate> from react-router-dom won't work.
        It watches the browser URL and tells React which component to render. */}
    <BrowserRouter>
      {/* AuthProvider wraps everything so ANY component can call useAuth()
          to get the current user, token, login(), or logout().
          Defined in: src/context/AuthContext.jsx */}
      <AuthProvider>
        {/* App renders the correct page based on the current URL.
            Defined in: src/App.jsx */}
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
