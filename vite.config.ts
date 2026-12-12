/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Hỏi Thủ quỹ trước khi nạp phiên bản mới (src/UpdatePrompt.tsx).
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Friends with Badminton',
        short_name: 'FWB',
        description: 'Sổ quỹ cầu lông cho Thủ quỹ',
        lang: 'vi',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#002D5C',
        // Manifest chỉ nhận một màu: màn chờ dùng nền tối của app (xem docs/ui.md).
        background_color: '#0b1726',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: [
          '**/*.{js,css,html,svg,png,ico,webmanifest}',
          // Chỉ các bộ chữ cần cho tiếng Việt, để mở offline vẫn đúng font (các bộ chữ khác không bao giờ được tải).
          '**/inter-{latin,latin-ext,vietnamese}-wght-normal-*.woff2',
          '**/outfit-{latin,latin-ext}-wght-normal-*.woff2',
        ],
        navigateFallback: '/index.html',
        // Nhận push Thông báo và bấm notification (public/push-sw.js, issue #66). Giữ generateSW thay vì
        // injectManifest: file này không cần Firebase SDK nên không phải build riêng. Push tắt thì file vẫn nạp
        // nhưng không bao giờ có push tới.
        importScripts: ['push-sw.js'],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // Test cần Firebase emulator chạy riêng (vitest.emulator.config.ts).
    exclude: ['**/node_modules/**', 'src/**/*.emulator.test.ts'],
    passWithNoTests: true,
  },
})
