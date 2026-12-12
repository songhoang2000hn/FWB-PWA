import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore'

const env = import.meta.env

export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  // Chỉ cần cho push (Firebase Cloud Messaging); thiếu thì phần push tự tắt (src/push).
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
})

/** Auth mặc định giữ phiên trong IndexedDB, nên mở lại app vẫn còn đăng nhập. */
export const auth = getAuth(app)

/** Firestore có offline persistence (IndexedDB), dùng chung được giữa nhiều tab. */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

export const usingEmulators = env.VITE_USE_EMULATORS === 'true'

// Phải nối emulator ngay sau khi khởi tạo, trước mọi lần đọc/ghi.
if (usingEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}
