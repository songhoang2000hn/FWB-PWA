// Thông báo (GLOSSARY: Tài khoản và quyền; issue #65): không có collection riêng, suy ra từ Lời mời (ADR 0011).
// - Gửi tới mình: Lời mời `pending` có email của mình; nằm trong danh sách cho tới khi được trả lời.
// - Mình gửi, đã được trả lời: Lời mời mình là người mời, đã `accepted`, `declined` hoặc `unlinked`.
//   `cancelled` (mình tự huỷ) và `removed` (mình Huỷ liên kết) không tạo Thông báo.
// Tên luôn là tên Người chơi, không bao giờ là tên Google; riêng Lời mời vào Nhóm bị từ chối thì dùng email.
import type { Invitation } from './access'

/** Loại Thông báo: có Lời mời mới, Lời mời mình gửi được đồng ý, bị từ chối, Người xem tự Huỷ liên kết. */
export type NotificationKind = 'invited' | 'accepted' | 'declined' | 'unlinked'

/** Một đoạn câu chữ của Thông báo; `{ strong }` là chữ in đậm (tên Người chơi trong Lời mời Liên kết). */
export type NotificationPart = string | { strong: string }

export interface AppNotification {
  /** Id của Lời mời (mỗi Lời mời tạo nhiều nhất một Thông báo tại một thời điểm). */
  id: string
  kind: NotificationKind
  invitation: Invitation
  /** Thời điểm của Thông báo (mili giây): lúc mời với Lời mời mới, lúc trả lời với các loại còn lại. */
  at: number
  /** Câu chữ, ví dụ "Huy A7 đã đồng ý Liên kết với Người chơi Huy A7". */
  parts: NotificationPart[]
}

/** Trạng thái Lời mời mình gửi có tạo Thông báo cho mình, và loại Thông báo tương ứng. */
const ANSWERED: Partial<Record<Invitation['status'], NotificationKind>> = {
  accepted: 'accepted',
  declined: 'declined',
  unlinked: 'unlinked',
}

/** Các trạng thái Lời mời mình gửi cần đọc để suy ra Thông báo (truy vấn phía Thủ quỹ). */
export const ANSWERED_STATUSES = Object.keys(ANSWERED) as Invitation['status'][]

/** Câu chữ của một Thông báo. */
function notificationParts(kind: NotificationKind, invitation: Invitation): NotificationPart[] {
  const link = invitation.kind === 'link'
  const player = invitation.playerName ?? ''
  // Tên Người chơi của người được mời: ghi khi đồng ý; Lời mời Liên kết thì là Người chơi trong Lời mời.
  const responder = invitation.responderName || player
  switch (kind) {
    case 'invited':
      return link
        ? [`${invitation.inviterName} đã mời bạn Liên kết với Người chơi `, { strong: player }]
        : [`${invitation.inviterName} đã mời bạn vào Nhóm`]
    case 'accepted':
      return link
        ? [`${responder} đã đồng ý Liên kết với Người chơi ${player}`]
        : [`${responder} đã đồng ý vào Nhóm và tự thêm mình vào Danh bạ`]
    case 'declined':
      // Lời mời vào Nhóm bị từ chối thì chưa có Người chơi nào: dùng email.
      return link ? [`${player} đã từ chối Liên kết với Người chơi ${player}`] : [`${invitation.email} đã từ chối Lời mời vào Nhóm`]
    case 'unlinked':
      return [`${responder} đã thôi vào Nhóm (Huỷ liên kết)`]
  }
}

/** Câu chữ của Thông báo dạng chữ thường (không in đậm). */
export function notificationText(notification: Pick<AppNotification, 'parts'>): string {
  return notification.parts.map((part) => (typeof part === 'string' ? part : part.strong)).join('')
}

/**
 * Danh sách Thông báo, mới nhất trước, từ các Lời mời gửi tới mình (`received`) và các Lời mời mình gửi (`sent`).
 * Chỉ lấy Lời mời gửi tới mình còn `pending`; Lời mời mình gửi chỉ lấy khi đã `accepted`, `declined`, `unlinked`.
 */
export function deriveNotifications(received: readonly Invitation[], sent: readonly Invitation[]): AppNotification[] {
  const notifications: AppNotification[] = []
  for (const invitation of received) {
    if (invitation.status !== 'pending') continue
    notifications.push({ id: invitation.id, kind: 'invited', invitation, at: invitation.createdAt, parts: notificationParts('invited', invitation) })
  }
  for (const invitation of sent) {
    const kind = ANSWERED[invitation.status]
    if (!kind) continue
    const at = invitation.respondedAt ?? invitation.createdAt
    notifications.push({ id: invitation.id, kind, invitation, at, parts: notificationParts(kind, invitation) })
  }
  return notifications.sort((a, b) => b.at - a.at || a.id.localeCompare(b.id))
}

/** Thông báo chưa đọc: mới hơn mốc đọc cuối `readAt` (chưa có mốc thì mọi Thông báo đều chưa đọc). */
export function isUnread(notification: Pick<AppNotification, 'at'>, readAt: number | null): boolean {
  return readAt === null || notification.at > readAt
}

/** Số Thông báo chưa đọc (số trên chuông). */
export function unreadCount(notifications: readonly Pick<AppNotification, 'at'>[], readAt: number | null): number {
  return notifications.filter((notification) => isUnread(notification, readAt)).length
}

/** Mốc đọc mới khi mở trang Thông báo: bây giờ, hoặc Thông báo mới nhất nếu đồng hồ máy khác đi trước. */
export function nextReadAt(notifications: readonly Pick<AppNotification, 'at'>[], now: number): number {
  return notifications.reduce((latest, notification) => Math.max(latest, notification.at), now)
}
