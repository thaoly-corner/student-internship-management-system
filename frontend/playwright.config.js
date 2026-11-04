import { defineConfig } from '@playwright/test'

// End-to-end against the REAL two-process stack (DEC-14): Spring Boot on :8080 with a seeded PostgreSQL,
// Vite on :5173 proxying /api. Start both first (README); SIMS_SEED_PASSWORD must match the seed run.
// NFR-07: latest Chrome and Edge at 1366x768.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:5173',
    viewport: { width: 1366, height: 768 },
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'edge', use: { channel: 'msedge' } },
  ],
})
