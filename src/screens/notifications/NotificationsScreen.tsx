import { useEffect, useState } from 'react'
import { useCurrentUser } from '../../app/authContext'
import { useNotifications } from '../../app/notificationsContext'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import { isUnread, nextReadAt, type AppNotification, type NotificationKind } from '../../domain'
import { setAppBadge } from '../../push'
import { Empty, Icon, MoreLoader, Screen, Segmented, Spinner, TopBar, formatRelativeTime, useIncrementalList, type IconName } from '../../ui'
import { InvitationActions } from '../invitations'
import { PushCard } from './PushCard'

type Filter = 'all' | 'invites'

/** Icon và màu nền icon theo loại Thông báo. */
const KIND_ICON: Record<NotificationKind, { icon: IconName; tone: string }> = {
  invited: { icon: 'mail', tone: 'sky' },
  accepted: { icon: 'check', tone: 'good' },
  declined: { icon: 'close', tone: 'danger' },
  unlinked: { icon: 'unlink', tone: 'mute' },
}

/**
 * Trang Thông báo (`/notifications`, kiểu A trong prototype nhánh `prototype/account-linking`): gom Thông báo của mọi
 * Nhóm, mới nhất trước, hiện dần 20 dòng một lần. Bộ lọc "Tất cả | Lời mời (n)"; "Lời mời" chỉ gồm Lời mời đang chờ
 * mình trả lời. Mở trang là đã đọc: ghi mốc đọc mới (số trên chuông về 0), còn chấm chưa đọc vẫn theo mốc lúc mở
 * trang để biết Thông báo nào mới. Đầu trang có thẻ "Bật thông báo trên máy này" (push, issue #66); mở trang thì xoá
 * badge trên icon app.
 */
export function NotificationsScreen() {
  const user = useCurrentUser()
  const { ready, error, notifications, readAt, unread } = useNotifications()
  const [filter, setFilter] = useState<Filter>('all')
  // Mốc đọc lúc mở trang (trước khi ghi mốc mới).
  const [opened, setOpened] = useState<{ readAt: number | null } | null>(null)
  if (ready && opened === null) setOpened({ readAt })

  useEffect(() => setAppBadge(0), [])

  // Đang mở trang thì mọi Thông báo, kể cả Thông báo vừa tới, đều là đã đọc.
  useEffect(() => {
    if (!ready || unread === 0) return
    dataLayer.markNotificationsRead(user.uid, nextReadAt(notifications, Date.now())).catch(() => {})
  }, [ready, unread, notifications, user.uid])

  const invites = notifications.filter((notification) => notification.kind === 'invited')
  const shown = filter === 'invites' ? invites : notifications
  const list = useIncrementalList(shown, filter)

  return (
    <Screen>
      <TopBar title="Thông báo" backTo={paths.home} />
      <div className="pad">
        <PushCard />
        {!ready && !error ? (
          <div className="center full-height">
            <Spinner large label="Đang tải Thông báo" />
          </div>
        ) : (
          <>
            {error && <p className="note">Không tải được đủ Thông báo: {error.message}</p>}
            <Segmented
              label="Lọc Thông báo"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'Tất cả' },
                { value: 'invites', label: `Lời mời (${invites.length})` },
              ]}
            />
            {list.total === 0 ? (
              <Empty icon="bell">{filter === 'invites' ? 'Chưa có Lời mời nào đang chờ bạn' : 'Chưa có Thông báo'}</Empty>
            ) : (
              <div role="list" aria-label="Thông báo" className="notice-list">
                {list.shown.map((notification) => (
                  <NotificationRow key={notification.id} notification={notification} unread={isUnread(notification, opened?.readAt ?? null)} />
                ))}
              </div>
            )}
            {list.loader && <MoreLoader {...list.loader} />}
          </>
        )}
      </div>
    </Screen>
  )
}

/**
 * Một dòng Thông báo: icon theo loại, câu chữ (đậm khi chưa đọc), dòng phụ gồm tên Nhóm và thời gian, chấm xanh
 * khi chưa đọc. Lời mời đang chờ có thêm Từ chối và Đồng ý ngay trên dòng.
 */
function NotificationRow({ notification, unread }: { notification: AppNotification; unread: boolean }) {
  const { icon, tone } = KIND_ICON[notification.kind]
  return (
    <div role="listitem" className={unread ? 'notice unread' : 'notice'}>
      <span className={`notice-icon ${tone}`} aria-hidden="true">
        <Icon name={icon} />
      </span>
      <div className="grow">
        <p className="notice-text">
          {notification.parts.map((part, i) => (typeof part === 'string' ? part : <b key={i}>{part.strong}</b>))}
        </p>
        <span className="notice-meta">
          <span>
            <Icon name="users" />
            {notification.invitation.groupName}
          </span>
          <span>
            <Icon name="clock" />
            {formatRelativeTime(notification.at)}
          </span>
        </span>
        {notification.kind === 'invited' && (
          <div className="notice-actions">
            <InvitationActions invitation={notification.invitation} />
          </div>
        )}
      </div>
      {unread && <span className="notice-dot" role="img" aria-label="Chưa đọc" />}
    </div>
  )
}
