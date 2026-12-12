import { useEffect } from 'react'
import { useLocation } from 'wouter'
import { dataLayer } from '../data'
import { flushPendingNotifies, pushEnabled, refreshThisDevice, setAppBadge } from '../push'
import { readLocal, writeLocal } from '../ui'
import { useNotifications } from './notificationsContext'

/**
 * Việc nền của push (issue #66) khi đã đăng nhập; không làm gì khi push đang tắt. Phải nằm trong
 * `NotificationsProvider`.
 * - Lưu `users/{uid}.email` (một lần cho mỗi email), để Worker tìm người được mời theo email.
 * - Máy đã cho phép thông báo thì lưu lại token FCM (không bao giờ hỏi quyền ở đây).
 * - Gửi lại các lần gọi Worker còn chờ: lúc mở app và mỗi khi có mạng lại.
 * - Badge trên icon app theo số Thông báo chưa đọc.
 * - Bấm notification khi app đang mở: service worker (public/push-sw.js) nhắn `fwb-open`, app chuyển trang.
 */
export function PushSync({ uid, email }: { uid: string; email: string | null }) {
  const { ready, unread } = useNotifications()
  const [, navigate] = useLocation()

  useEffect(() => {
    if (!pushEnabled) return
    const key = `fwb.pushEmail.${uid}`
    if (email && readLocal(key) !== email) {
      dataLayer.saveAccountEmail(uid, email).then(
        () => writeLocal(key, email),
        () => {},
      )
    }
    refreshThisDevice(uid).catch(() => {})
    const flush = () => void flushPendingNotifies(uid).catch(() => {})
    flush()
    window.addEventListener('online', flush)
    return () => window.removeEventListener('online', flush)
  }, [uid, email])

  useEffect(() => {
    if (ready) setAppBadge(unread)
  }, [ready, unread])

  useEffect(() => {
    if (!pushEnabled || !('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown; url?: unknown } | null
      if (data?.type === 'fwb-open' && typeof data.url === 'string' && data.url.startsWith('/')) navigate(data.url)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])

  return null
}
