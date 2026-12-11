import { defineConfig, devices } from '@playwright/test'

// Chạy qua `npm run test:e2e`: Firebase emulator (Auth + Firestore, project demo-fwb) do
// `firebase emulators:exec` khởi động; Playwright tự build ở mode e2e và chạy bản preview,
// để test đúng bản build có service worker.
const PORT = 4173

export default defineConfig({
  testDir: './e2e',
  // Xoá sạch emulator một lần; mỗi test dùng tài khoản riêng nên chạy song song được (e2e/support).
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'mobile-chrome', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: `npx vite build --mode e2e && npx vite preview --mode e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
