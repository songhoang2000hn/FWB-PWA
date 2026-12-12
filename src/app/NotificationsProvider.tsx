import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { dataLayer } from '../data'
import { deriveNotifications, unreadCount, type Invitation } from '../domain'
import { useMyInvitations } from './invitationsContext'
import { NotificationsContext, type NotificationsState } from './notificationsContext'

/**
 * Theo dõi Thông báo của Tài khoản `uid`: Lời mời đang chờ gửi tới mình (lấy từ `MyInvitationsProvider`, nên phải
 * nằm bên trong provider đó), Lời mời mình gửi đã được trả lời, và mốc đọc cuối `users/{uid}.notificationsReadAt`.
 */
export function NotificationsProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const received = useMyInvitations()
  const [sent, setSent] = useState<Invitation[] | null>(null)
  const [readAt, setReadAt] = useState<{ value: number | null } | null>(null)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    const stops = [
      dataLayer.subscribeAnsweredInvitations(uid, setSent, setError),
      dataLayer.subscribeNotificationsReadAt(uid, (value) => setReadAt({ value }), setError),
    ]
    return () => stops.forEach((stop) => stop())
  }, [uid])

  const value = useMemo<NotificationsState>(() => {
    const mine = received.status === 'ready' ? received.invitations : []
    const notifications = deriveNotifications(mine, sent ?? [])
    const mark = readAt?.value ?? null
    return {
      ready: received.status === 'ready' && sent !== null && readAt !== null,
      error: received.status === 'error' ? received.error : error,
      notifications,
      readAt: mark,
      // Chưa biết mốc đọc thì chưa đếm, để chuông không nháy số rồi về 0.
      unread: readAt === null ? 0 : unreadCount(notifications, mark),
    }
  }, [received, sent, readAt, error])

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}
