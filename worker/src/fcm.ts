// Gửi một push tới một thiết bị qua FCM HTTP v1 (https://firebase.google.com/docs/cloud-messaging/send/v1-api).
// Chỉ gửi `data` (không có khối `notification`): service worker của app (public/push-sw.js) tự hiện notification
// và đặt badge, nên không cần Firebase SDK trong service worker.
import { usingEmulator, type Env } from './env'

/** Nội dung push; FCM chỉ nhận giá trị chuỗi trong `data`. */
export interface PushData {
  title: string
  body: string
  /** Trang mở khi bấm notification. */
  url: string
  /** Số Thông báo chưa đọc của người nhận (badge trên icon app). */
  badge: string
  /** Gộp notification của cùng một Lời mời, cùng trạng thái. */
  tag: string
}

/** Kết quả gửi: được nhận, token không còn dùng được (xoá thiết bị), hoặc lỗi khác (thử lại sau). */
export type SendResult = 'sent' | 'unregistered' | 'failed'

export async function sendPush(env: Env, token: string, deviceToken: string, data: PushData): Promise<SendResult> {
  // Thử ở máy với emulator: không có FCM, coi như đã gửi.
  if (usingEmulator(env)) return 'sent'
  const response = await fetch(`https://fcm.googleapis.com/v1/projects/${env.FIREBASE_PROJECT_ID}/messages:send`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      message: {
        token: deviceToken,
        data,
        // Gửi ngay cả khi máy đang tiết kiệm pin; giữ tối đa 7 ngày nếu máy đang tắt.
        webpush: { headers: { Urgency: 'high', TTL: String(7 * 24 * 3600) } },
      },
    }),
  })
  if (response.ok) return 'sent'
  if (response.status === 404) return 'unregistered'
  const body = (await response.json().catch(() => null)) as { error?: { details?: { errorCode?: string }[] } } | null
  if (body?.error?.details?.some((detail) => detail.errorCode === 'UNREGISTERED')) return 'unregistered'
  return 'failed'
}
