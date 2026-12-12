// Push Thông báo qua Cloudflare Worker và FCM, badge trên icon app (issue #66, ADR 0011). Mọi hàm ở đây không làm
// gì khi push đang tắt (thiếu `VITE_PUSH_WORKER_URL`). Firebase Messaging chỉ được tải khi bật thông báo.
import { dataLayer } from '../data'
import { app, auth } from '../firebase'
import { readLocal, writeLocal } from '../ui'
import { deviceSetupConfigured, pushEnabled, pushWorkerUrl, vapidKey } from './config'
import { createNotifyQueue } from './notifyQueue'

export { deviceSetupConfigured, pushEnabled } from './config'
export { browserPushEnvironment, pushCardState, type PushCardState } from './pushState'

const QUEUE_KEY = 'fwb.pushQueue'

const queue = createNotifyQueue({
  read: () => readLocal(QUEUE_KEY),
  write: (value) => writeLocal(QUEUE_KEY, value),
  async send(invitationId) {
    const user = auth.currentUser
    if (!user || !pushWorkerUrl) return 401
    const idToken = await user.getIdToken()
    const response = await fetch(`${pushWorkerUrl}/notify`, {
      method: 'POST',
      headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
      body: JSON.stringify({ invitationId }),
    })
    return response.status
  },
  now: () => Date.now(),
})

/**
 * Báo Worker gửi push về Lời mời vừa ghi (tạo, đồng ý, từ chối, tự Huỷ liên kết). Xếp vào hàng đợi ngay (app có
 * thể bị đóng trước khi có mạng), gọi Worker khi `committed` xong (server đã nhận bản ghi). Ghi thất bại thì bỏ khỏi
 * hàng. Không gọi được Worker thì gửi lại khi có mạng hoặc lần mở app sau.
 */
export function notifyInvitation(invitationId: string, committed: Promise<unknown> = Promise.resolve()): void {
  const uid = auth.currentUser?.uid
  if (!pushEnabled || !uid) return
  queue.enqueue(uid, invitationId)
  committed.then(
    () => {
      queue.markReady(uid, invitationId)
      return queue.flush(uid)
    },
    () => queue.remove(uid, invitationId),
  )
}

/**
 * Gửi lại các lần gọi Worker đang chờ của Tài khoản `uid` (mở app, có mạng lại). Bản ghi từ lần mở app trước có thể
 * vẫn nằm trong bộ nhớ đệm của Firestore: chờ server nhận hết rồi mới gọi Worker.
 */
export async function flushPendingNotifies(uid: string): Promise<void> {
  if (!pushEnabled || queue.pending().every((item) => item.uid !== uid)) return
  await dataLayer.waitForPendingWrites()
  queue.markReady(uid)
  await queue.flush(uid)
}

/** Chờ service worker của app sẵn sàng; không có (ví dụ `npm run dev`) thì báo lỗi sau 10 giây. */
function serviceWorkerReady(): Promise<ServiceWorkerRegistration> {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Chưa có service worker.')), 10_000)),
  ])
}

/** Lấy token FCM của máy này (qua service worker của app) và lưu vào `users/{uid}/devices/{token}`. */
async function registerDevice(uid: string): Promise<void> {
  if (!deviceSetupConfigured || !vapidKey) throw new Error('Push chưa được cấu hình.')
  const { getMessaging, getToken, isSupported } = await import('firebase/messaging')
  if (!(await isSupported())) throw new Error('Trình duyệt không hỗ trợ push.')
  const token = await getToken(getMessaging(app), { vapidKey, serviceWorkerRegistration: await serviceWorkerReady() })
  await dataLayer.saveDevice(uid, token, navigator.userAgent)
}

/** Bấm Bật trên thẻ: xin quyền rồi lưu thiết bị. Trả về quyền sau khi hỏi. */
export async function enablePushOnThisDevice(uid: string): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission()
  if (permission === 'granted') await registerDevice(uid)
  return permission
}

/**
 * Mở app khi đã cho phép thông báo: lưu lại token (FCM có thể đổi token, hoặc máy vừa đăng nhập Tài khoản khác).
 * Không bao giờ hỏi quyền.
 */
export async function refreshThisDevice(uid: string): Promise<void> {
  if (!deviceSetupConfigured || !('Notification' in window) || Notification.permission !== 'granted') return
  await registerDevice(uid)
}

/** Số trên icon app (badge); 0 là xoá. Trình duyệt không hỗ trợ thì bỏ qua. */
export function setAppBadge(count: number): void {
  if (!pushEnabled) return
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  const done = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.()
  done?.catch(() => {})
}
