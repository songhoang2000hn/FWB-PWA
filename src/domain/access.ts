// Tài khoản và quyền trong một Nhóm (GLOSSARY: Tài khoản, Người xem, Liên kết, Lời mời; ADR 0010).
// Chỉ có hai vai trò: Thủ quỹ (chủ Nhóm, `ownerId`) ghi được sổ; Người xem (`roles[uid] == 'viewer'`) chỉ xem.

import type { CreatedAt, Player } from './types'

/** Vai trò của một Tài khoản trong một Nhóm. */
export type GroupRole = 'treasurer' | 'viewer'

/** Phần của tài liệu Nhóm quyết định ai vào được Nhóm. */
export interface GroupAccess {
  ownerId: string
  /** uid → `'viewer'`: các Người xem của Nhóm. */
  roles?: Readonly<Record<string, string>>
}

/** Vai trò của Tài khoản `uid` trong Nhóm; `null` khi Tài khoản đó không vào được Nhóm. */
export function groupRole(group: GroupAccess, uid: string): GroupRole | null {
  if (group.ownerId === uid) return 'treasurer'
  if (group.roles?.[uid] === 'viewer') return 'viewer'
  return null
}

/** Chỉ Thủ quỹ ghi được sổ; Người xem không ghi được gì (ADR 0010). */
export function canWrite(role: GroupRole | null): boolean {
  return role === 'treasurer'
}

/** Loại Lời mời: Liên kết với một Người chơi có sẵn, hoặc vào Nhóm rồi tự thêm mình vào Danh bạ. */
export type InvitationKind = 'link' | 'join'

/**
 * Trạng thái Lời mời: đang chờ, đã đồng ý, đã từ chối, Thủ quỹ huỷ trước khi trả lời, Người xem tự Huỷ
 * liên kết (`unlinked`), Thủ quỹ Huỷ liên kết Người xem (`removed`).
 */
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'unlinked' | 'removed'

/** Lời mời một email vào Nhóm làm Người xem. Tên luôn là tên Người chơi, không phải tên Google. */
export interface Invitation {
  id: string
  groupId: string
  groupName: string
  inviterId: string
  /** Tên Người chơi của Thủ quỹ lúc mời. */
  inviterName: string
  /** Email Google của người được mời, viết thường. */
  email: string
  kind: InvitationKind
  /** Người chơi sẽ Liên kết (chỉ Lời mời Liên kết). */
  playerId?: string
  playerName?: string
  /**
   * Tên các Người chơi trong Danh bạ lúc mời (chỉ Lời mời vào Nhóm): người được mời chưa đọc được Danh bạ,
   * nên dùng danh sách này để cảnh báo trùng tên khi tự thêm mình.
   */
  playerNames?: string[]
  status: InvitationStatus
  createdAt: CreatedAt
  respondedAt?: number
  responderId?: string
  /** Tên Người chơi của người được mời sau khi đồng ý. */
  responderName?: string
}

/** Một Người xem đang vào Nhóm (`groups/{id}/accounts/{uid}`); chỉ Thủ quỹ và chính người đó đọc được. */
export interface GroupAccount {
  uid: string
  email: string
  playerId: string
  invitationId: string
  joinedAt: number
}

/** Chuẩn hoá email để so và lưu: bỏ khoảng trắng, viết thường. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Email có dạng `ten@mien.tld` không (kiểm tra đơn giản, đủ để bắt gõ nhầm). */
export function isEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

/** Lý do không tạo được Lời mời. */
export type InviteProblem =
  | { kind: 'invalidEmail' }
  /** Email đã vào Nhóm: là Thủ quỹ hoặc một Người xem (kèm tên Người chơi nếu có). */
  | { kind: 'alreadyInGroup'; playerName?: string }
  /** Email đã có Lời mời đang chờ vào Nhóm này. */
  | { kind: 'alreadyInvited' }
  /** Người chơi đã Liên kết với một Tài khoản. */
  | { kind: 'playerLinked' }
  /** Người chơi đã có một Lời mời đang chờ (mỗi Người chơi có nhiều nhất một). */
  | { kind: 'playerInvited'; email: string }

/**
 * Kiểm tra trước khi Thủ quỹ tạo Lời mời cho `email` (kèm Người chơi `playerId` khi là Lời mời Liên kết).
 * `invitations` là các Lời mời của Nhóm (mọi trạng thái); chỉ Lời mời đang chờ mới được tính.
 */
export function inviteProblem(input: {
  email: string
  playerId?: string
  ownerEmail: string | null
  ownerId: string
  players: readonly Player[]
  accounts: readonly GroupAccount[]
  invitations: readonly Invitation[]
}): InviteProblem | null {
  const email = normalizeEmail(input.email)
  if (!isEmail(email)) return { kind: 'invalidEmail' }
  const playerOf = (uid: string) => input.players.find((p) => p.accountId === uid)?.name
  if (input.ownerEmail !== null && normalizeEmail(input.ownerEmail) === email) {
    return { kind: 'alreadyInGroup', playerName: playerOf(input.ownerId) }
  }
  const account = input.accounts.find((a) => normalizeEmail(a.email) === email)
  if (account) return { kind: 'alreadyInGroup', playerName: playerOf(account.uid) }
  const pending = input.invitations.filter((i) => i.status === 'pending')
  if (input.playerId !== undefined) {
    if (input.players.find((p) => p.id === input.playerId)?.accountId !== undefined) return { kind: 'playerLinked' }
    const forPlayer = pending.find((i) => i.playerId === input.playerId)
    if (forPlayer) return { kind: 'playerInvited', email: forPlayer.email }
  }
  if (pending.some((i) => i.email === email)) return { kind: 'alreadyInvited' }
  return null
}

/** Lời mời đang chờ của Người chơi `playerId` (mỗi Người chơi có nhiều nhất một). */
export function pendingInvitationOf(invitations: readonly Invitation[], playerId: string): Invitation | undefined {
  return invitations.find((i) => i.status === 'pending' && i.playerId === playerId)
}

/**
 * Các Nhóm hiện trong danh sách của Tài khoản `uid`: Nhóm của mình (kể cả đã xoá, để Khôi phục) và Nhóm mình là
 * Người xem. Nhóm bị Thủ quỹ xoá thì ẩn với Người xem. Nhóm không vào được thì bỏ.
 */
export function accountGroups<T extends GroupAccess & { deletedAt?: number }>(groups: readonly T[], uid: string): T[] {
  return groups.filter((group) => {
    const role = groupRole(group, uid)
    return role === 'treasurer' || (role === 'viewer' && group.deletedAt === undefined)
  })
}
