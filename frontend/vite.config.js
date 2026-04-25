import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // Proxy API calls during development so you don't need CORS locally.
    // Any request to /api/... gets forwarded to your Express server.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
