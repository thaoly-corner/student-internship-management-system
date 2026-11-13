import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Two-process local run (DEC-14): Vite proxies /api to Spring Boot so the browser sees one origin
// and the session + XSRF cookies work without CORS. SIMS_API_TARGET overrides the backend address
// (for example when port 8080 is taken on a developer machine).
const apiTarget = process.env.SIMS_API_TARGET || 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: apiTarget, changeOrigin: false },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    css: true,
    // Typing-heavy form tests exceed the 5 s default on slower Windows machines under a full parallel run.
    testTimeout: 15000,
  },
})
