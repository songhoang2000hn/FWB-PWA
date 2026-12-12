// `POST /notify { invitationId }`: gửi push Thông báo về một Lời mời vừa được ghi (ADR 0011).
// Người gọi phải đúng vai theo trạng thái Lời mời; nội dung và badge suy ra từ Firestore bằng chính module domain
// của app (`deriveNotifications`, `unreadCount`), nên câu chữ giống hệt trang Thông báo.
import { deriveNotifications, notificationText, unreadCount, type Invitation, type NotificationKind } from '../../src/domain'
import type { Env } from './env'
import { sendPush, type PushData } from './fcm'
import type { FieldValue, Firestore, FirestoreDoc } from './firestore'

/** Trang mở khi bấm notification. */
export const NOTIFICATIONS_URL = '/notifications'

/** Ai nhận push về Lời mời ở trạng thái hiện tại, do ai gọi. */
export type PushPlan =
  | { action: 'send'; kind: NotificationKind; to: 'invitee' | 'inviter' }
  | { action: 'skip' }
  | { action: 'forbidden' }

/**
 * Chọn người nhận theo trạng thái Lời mời:
 * - `pending`: người gọi phải là người mời; gửi cho người được mời (tìm theo email).
 * - `accepted`, `declined`, `unlinked`: người gọi phải là người trả lời (`responderId`); gửi cho người mời.
 * - Trạng thái khác (`cancelled`, `removed`): không gửi. Người gọi không dính tới Lời mời thì vẫn bị từ chối.
 */
export function planPush(invitation: Pick<Invitation, 'status' | 'inviterId' | 'responderId'>, caller: string): PushPlan {
  switch (invitation.status) {
    case 'pending':
      return caller === invitation.inviterId ? { action: 'send', kind: 'invited', to: 'invitee' } : { action: 'forbidden' }
    case 'accepted':
    case 'declined':
    case 'unlinked':
      return invitation.responderId !== undefined && caller === invitation.responderId
        ? { action: 'send', kind: invitation.status, to: 'inviter' }
        : { action: 'forbidden' }
    default:
      return caller === invitation.inviterId || caller === invitation.responderId ? { action: 'skip' } : { action: 'forbidden' }
  }
}

const str = (value: FieldValue | undefined): string | undefined => (typeof value === 'string' ? value : undefined)
const num = (value: FieldValue | undefined): number | undefined => (typeof value === 'number' ? value : undefined)

/** Lời mời từ tài liệu Firestore REST, cùng dạng với `toInvitation` của lớp dữ liệu app. */
export function toInvitation(doc: FirestoreDoc): Invitation {
  const f = doc.fields
  const invitation: Invitation = {
    id: doc.id,
    groupId: str(f.groupId) ?? '',
    groupName: str(f.groupName) ?? '',
    inviterId: str(f.inviterId) ?? '',
    inviterName: str(f.inviterName) ?? '',
    email: str(f.email) ?? '',
    kind: f.kind === 'join' ? 'join' : 'link',
    status: (str(f.status) ?? 'pending') as Invitation['status'],
    createdAt: num(f.createdAt) ?? 0,
  }
  if (str(f.playerId)) invitation.playerId = str(f.playerId)
  if (str(f.playerName)) invitation.playerName = str(f.playerName)
  if (num(f.respondedAt) !== undefined) invitation.respondedAt = num(f.respondedAt)
  if (str(f.responderId)) invitation.responderId = str(f.responderId)
  if (str(f.responderName)) invitation.responderName = str(f.responderName)
  return invitation
}

/** Số Thông báo chưa đọc của Tài khoản `uid` (email `email`), tính như chuông trong app. */
export async function unreadFor(db: Firestore, uid: string, email: string | undefined): Promise<number> {
  const [received, sent, user] = await Promise.all([
    email ? db.whereEqual('invitations', 'email', email) : Promise.resolve([]),
    db.whereEqual('invitations', 'inviterId', uid),
    db.get('users', uid),
  ])
  const notifications = deriveNotifications(received.map(toInvitation), sent.map(toInvitation))
  return unreadCount(notifications, num(user?.fields.notificationsReadAt) ?? null)
}

/** Một người nhận push: uid và email (để tính badge). */
interface Recipient {
  uid: string
  email?: string
}

async function recipients(db: Firestore, invitation: Invitation, to: 'invitee' | 'inviter'): Promise<Recipient[]> {
  if (to === 'invitee') {
    const users = await db.whereEqual('users', 'email', invitation.email)
    return users.map((user) => ({ uid: user.id, email: invitation.email }))
  }
  const inviter = await db.get('users', invitation.inviterId)
  return [{ uid: invitation.inviterId, email: str(inviter?.fields.email) }]
}

export interface NotifyResult {
  status: number
  body: Record<string, unknown>
}

/**
 * Gửi push cho Lời mời `invitationId`, người gọi là `caller` (uid đã xác thực).
 * Chống gửi trùng: `pushedStatus` của Lời mời ghi trạng thái đã gửi push. Worker giữ chỗ trước khi gửi (ghi có
 * điều kiện tài liệu chưa đổi, nên hai lời gọi cùng lúc chỉ một bên gửi), và trả lại chỗ nếu mọi thiết bị đều lỗi
 * tạm thời để app gọi lại sau.
 */
export async function notify(env: Env, db: Firestore, accessToken: string, invitationId: string, caller: string): Promise<NotifyResult> {
  const doc = await db.get('invitations', invitationId)
  if (!doc) return { status: 404, body: { error: 'Không có Lời mời này.' } }
  const invitation = toInvitation(doc)
  const plan = planPush(invitation, caller)
  if (plan.action === 'forbidden') return { status: 403, body: { error: 'Bạn không gửi được thông báo cho Lời mời này.' } }
  if (plan.action === 'skip') return { status: 200, body: { sent: 0, skipped: 'status' } }

  const previous = str(doc.fields.pushedStatus) ?? null
  if (previous === invitation.status) return { status: 200, body: { sent: 0, skipped: 'duplicate' } }
  const claimed = await db.setString(['invitations', invitationId], 'pushedStatus', invitation.status, doc.updateTime)
  if (!claimed) return { status: 409, body: { error: 'Lời mời vừa thay đổi, thử lại.' } }

  const [notification] = plan.to === 'invitee' ? deriveNotifications([invitation], []) : deriveNotifications([], [invitation])
  let sent = 0
  let removed = 0
  let failed = 0
  for (const recipient of await recipients(db, invitation, plan.to)) {
    const devices = await db.list('users', recipient.uid, 'devices')
    if (devices.length === 0) continue
    const data: PushData = {
      title: invitation.groupName || 'FWB',
      body: notificationText(notification),
      url: NOTIFICATIONS_URL,
      badge: String(await unreadFor(db, recipient.uid, recipient.email)),
      tag: `${invitation.id}-${invitation.status}`,
    }
    for (const device of devices) {
      const result = await sendPush(env, accessToken, device.id, data)
      if (result === 'sent') sent++
      else if (result === 'unregistered') {
        removed++
        await db.delete('users', recipient.uid, 'devices', device.id)
      } else failed++
    }
  }

  if (failed > 0 && sent === 0) {
    // Không thiết bị nào nhận được: trả lại chỗ để lần gọi sau gửi lại.
    await db.setString(['invitations', invitationId], 'pushedStatus', previous)
    return { status: 502, body: { error: 'FCM chưa nhận được push, thử lại sau.', failed } }
  }
  return { status: 200, body: { sent, removed, failed } }
}
