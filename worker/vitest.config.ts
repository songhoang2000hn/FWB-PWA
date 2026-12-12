import { defineConfig } from 'vitest/config'

// Unit test của Worker chạy trên Node (có WebCrypto, fetch); mọi lời gọi ra ngoài đều được mock.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
  },
})
