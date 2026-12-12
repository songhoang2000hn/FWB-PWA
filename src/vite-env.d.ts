interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string
  readonly VITE_FIREBASE_AUTH_DOMAIN: string
  readonly VITE_FIREBASE_PROJECT_ID: string
  readonly VITE_FIREBASE_APP_ID: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_USE_EMULATORS?: string
  /** Push (issue #66): URL của Cloudflare Worker; không có thì tắt toàn bộ phần push. */
  readonly VITE_PUSH_WORKER_URL?: string
  /** Push: khoá Web Push (VAPID) công khai trong Firebase console → Cloud Messaging. */
  readonly VITE_FIREBASE_VAPID_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
