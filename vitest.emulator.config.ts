import { defineConfig } from 'vitest/config'

// Test chạy trên Firebase emulator (Security Rules, lớp dữ liệu). Không nằm trong `npm test`;
// chạy qua `npm run test:emulator` hoặc `npm run test:e2e` (cả hai tự bật emulator).
export default defineConfig({
  test: {
    include: ['src/**/*.emulator.test.ts'],
    // Các file dùng chung một emulator (project demo-fwb) và có file xoá sạch Firestore: chạy lần lượt.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
})
