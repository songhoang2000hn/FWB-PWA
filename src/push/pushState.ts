// Trạng thái thẻ "Bật thông báo trên máy này" ở đầu trang Thông báo (issue #66; prototype nhánh
// `prototype/account-linking`, màn Thông báo). Không hỏi quyền lúc đăng nhập, chỉ khi bấm Bật trên thẻ.

/** - `off`: chưa bật, có nút Bật. `iosInstall`: iPhone chưa Thêm vào Màn hình chính. `blocked`: bị chặn, một dòng
 *  hướng dẫn bật lại. `hidden`: đã bật, push đang tắt, hoặc trình duyệt không hỗ trợ. */
export type PushCardState = 'off' | 'iosInstall' | 'blocked' | 'hidden'

export interface PushEnvironment {
  /** Bản build có bật push (đủ cấu hình). */
  configured: boolean
  /** iPhone, iPad. */
  ios: boolean
  /** Đang chạy như app đã cài (`display-mode: standalone`). */
  standalone: boolean
  /** Trình duyệt có Notification, service worker và Push API. */
  supported: boolean
  permission: NotificationPermission
}

export function pushCardState(env: PushEnvironment): PushCardState {
  if (!env.configured) return 'hidden'
  // Safari trên iPhone chỉ cho push với app đã Thêm vào Màn hình chính (iOS 16.4 trở lên).
  if (env.ios && !env.standalone) return 'iosInstall'
  if (!env.supported) return 'hidden'
  if (env.permission === 'denied') return 'blocked'
  if (env.permission === 'granted') return 'hidden'
  return 'off'
}

/** iPhone, iPad (iPadOS báo là Mac nhưng có màn cảm ứng). */
export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/** Môi trường của máy này (trình duyệt). */
export function browserPushEnvironment(configured: boolean): PushEnvironment {
  const supported = 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
  return {
    configured,
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints),
    standalone:
      window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
    supported,
    permission: supported ? Notification.permission : 'default',
  }
}
