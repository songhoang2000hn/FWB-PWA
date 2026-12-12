import type { ReactNode } from 'react'
import { useLocation } from 'wouter'
import { useNotifications } from '../../app/notificationsContext'
import { paths } from '../../app/routes'
import { Icon, TopBarExtraContext } from '../../ui'

/** Chuông Thông báo cuối header, kèm số Thông báo chưa đọc; bấm vào mở trang Thông báo. */
export function NotificationBell() {
  const { unread } = useNotifications()
  const [, navigate] = useLocation()
  return (
    <button
      type="button"
      className="icon-button bell"
      aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
      onClick={() => navigate(paths.notifications)}
    >
      <Icon name="bell" />
      {unread > 0 && (
        <span className="bell-badge" aria-hidden="true" data-testid="notification-badge">
          {unread > 99 ? '99+' : unread}
        </span>
      )}
    </button>
  )
}

/** Các màn bên trong có chuông Thông báo trên header (màn bắt đầu, mọi màn trong Nhóm). */
export function WithNotificationBell({ children }: { children: ReactNode }) {
  return <TopBarExtraContext.Provider value={<NotificationBell />}>{children}</TopBarExtraContext.Provider>
}
