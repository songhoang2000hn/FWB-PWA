// Thông báo trong app (issue #65): suy ra từ Lời mời (`deriveNotifications`), kèm mốc đọc cuối của Tài khoản.
// Provider nằm ở `NotificationsProvider.tsx`, bọc toàn bộ phần app đã đăng nhập.
import { createContext, useContext } from 'react'
import type { AppNotification } from '../domain'

export interface NotificationsState {
  /** Đã có kết quả từ mọi nguồn (Lời mời gửi tới mình, Lời mời mình gửi, mốc đọc). */
  ready: boolean
  error: Error | null
  /** Mới nhất trước. */
  notifications: AppNotification[]
  /** Mốc đọc cuối (mili giây); `null` là chưa đọc lần nào. */
  readAt: number | null
  /** Số Thông báo chưa đọc (số trên chuông). */
  unread: number
}

export const NO_NOTIFICATIONS: NotificationsState = { ready: false, error: null, notifications: [], readAt: null, unread: 0 }

export const NotificationsContext = createContext<NotificationsState>(NO_NOTIFICATIONS)

/** Thông báo của Tài khoản đang đăng nhập. */
export function useNotifications(): NotificationsState {
  return useContext(NotificationsContext)
}
