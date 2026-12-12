// Cấu hình push (issue #66, ADR 0011). Không có `VITE_PUSH_WORKER_URL` thì toàn bộ phần push tắt: không gọi
// Worker, không hiện thẻ bật thông báo, không đặt badge, không lưu email; Thông báo trong app vẫn chạy như cũ.
const env = import.meta.env

/** URL gốc của Cloudflare Worker (không có `/` ở cuối); `null` là push đang tắt. */
export const pushWorkerUrl: string | null = env.VITE_PUSH_WORKER_URL?.trim().replace(/\/+$/, '') || null

/** Push có bật cho bản build này không. */
export const pushEnabled = pushWorkerUrl !== null

/** Khoá VAPID công khai để lấy token FCM. */
export const vapidKey: string | null = env.VITE_FIREBASE_VAPID_KEY?.trim() || null

/** Máy này bật được nhận push không (đủ cấu hình FCM). */
export const deviceSetupConfigured = pushEnabled && vapidKey !== null && Boolean(env.VITE_FIREBASE_MESSAGING_SENDER_ID)
