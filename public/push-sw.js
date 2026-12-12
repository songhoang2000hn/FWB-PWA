// Nhận push Thông báo (issue #66, ADR 0011). Service worker chính (sw.js, do vite-plugin-pwa sinh bằng generateSW)
// nạp file này bằng `importScripts`. Worker gửi FCM chỉ có `data` (title, body, url, badge, tag), nên không cần
// Firebase SDK ở đây: tự hiện notification và đặt badge trên icon app.

self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = {}
  }
  const data = payload.data || {}
  const notification = payload.notification || {}
  const title = data.title || notification.title || 'FWB'
  const body = data.body || notification.body || ''
  const url = data.url || '/notifications'
  const badge = Number(data.badge)

  const tasks = [
    self.registration.showNotification(title, {
      body,
      tag: data.tag || undefined,
      icon: '/pwa-192x192.png',
      badge: '/pwa-64x64.png',
      lang: 'vi',
      data: { url },
    }),
  ]
  // Badge trên icon app: số Thông báo chưa đọc của người nhận. Trình duyệt không hỗ trợ thì bỏ qua.
  if (Number.isFinite(badge) && 'setAppBadge' in self.navigator) {
    tasks.push((badge > 0 ? self.navigator.setAppBadge(badge) : self.navigator.clearAppBadge()).catch(() => {}))
  }
  event.waitUntil(Promise.all(tasks))
})

// Bấm vào notification: focus cửa sổ app đang mở và nhờ app chuyển tới trang Thông báo (src/app/PushSync.tsx, không
// tải lại trang); chưa mở thì mở mới.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL((event.notification.data && event.notification.data.url) || '/notifications', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows.find((item) => new URL(item.url).origin === self.location.origin)
      if (client) {
        client.postMessage({ type: 'fwb-open', url: new URL(target).pathname })
        await client.focus()
        return
      }
      await self.clients.openWindow(target)
    })(),
  )
})
