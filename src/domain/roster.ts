// Danh bạ: Người chơi và lịch sử của họ (spec #1, user stories 18–28).

import type { LedgerState, PlayerDebt, ShareLine } from './ledger'
import { effectiveMonthlyFee } from './monthlyFees'
import { compareSessions } from './playTime'
import type { GroupData, IsoDate, Membership, Player, PlayTime, Vnd, YearMonth } from './types'

/**
 * Người chơi đã có trong một bản ghi gốc nào chưa: Kỳ thành viên, Người tham gia của Buổi chơi,
 * hoặc Phí tháng đã đóng. Đã được tham chiếu thì không được xoá (user story 28).
 */
export function isPlayerReferenced(
  group: Pick<GroupData, 'memberships' | 'sessions' | 'monthlyFees'>,
  playerId: string,
): boolean {
  return (
    group.memberships.some((m) => m.playerId === playerId) ||
    group.sessions.some((s) => s.participants.some((p) => p.playerId === playerId)) ||
    group.monthlyFees.some((f) => Object.hasOwn(f.paidOn, playerId))
  )
}

/**
 * Người chơi Liên kết với Tài khoản `accountId` trong Danh bạ của một Nhóm (ví dụ Người chơi của chính
 * Thủ quỹ); `undefined` khi Tài khoản đó chưa Liên kết. Mỗi Tài khoản có tối đa một Liên kết trong một Nhóm.
 */
export function linkedPlayer(players: readonly Player[], accountId: string): Player | undefined {
  return players.find((p) => p.accountId === accountId)
}

/** Tên đã chuẩn hoá để so: bỏ khoảng trắng thừa, không phân biệt hoa thường. */
function nameKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi')
}

/**
 * Danh bạ đã có Người chơi trùng tên `name` chưa (không phân biệt hoa thường, bỏ khoảng trắng thừa).
 * Khi sửa, truyền `exceptId` là chính Người chơi đang sửa.
 */
export function playerNameTaken(players: readonly Player[], name: string, exceptId?: string): boolean {
  const key = nameKey(name)
  return players.some((p) => p.id !== exceptId && nameKey(p.name) === key)
}

/** Lịch sử của một Người chơi (user story 26). Mọi danh sách xếp mới nhất trước. */
export interface PlayerHistory {
  memberships: Membership[]
  /** Các Buổi chơi người này là Người tham gia, kể cả Buổi chơi sau hôm nay. */
  sessions: PlayerSessionLine[]
  monthlyFeesPaid: PaidMonthlyFee[]
  /** Công nợ hiện tại (như `LedgerState.debts`); `null` khi không nợ. */
  debt: PlayerDebt | null
}

export interface PlayerSessionLine {
  sessionId: string
  date: IsoDate
  playTime: PlayTime
  unsettled: boolean
  /** Phần chia, tư cách và trạng thái của người này ở Buổi chơi đó. */
  share: ShareLine
}

export interface PaidMonthlyFee {
  month: YearMonth
  paidOn: IsoDate
  /** Mức Phí tháng hiệu lực của tháng đó; `null` khi chưa có mức. */
  amount: Vnd | null
}

/** Lịch sử của Người chơi `playerId`, lấy từ dữ liệu gốc và trạng thái sổ đã tính của Nhóm. */
export function playerHistory(group: GroupData, ledger: LedgerState, playerId: string): PlayerHistory {
  const newestFirst = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0)

  const memberships = group.memberships
    .filter((m) => m.playerId === playerId)
    .sort((a, b) => newestFirst(a.startMonth, b.startMonth))

  const sessions: PlayerSessionLine[] = []
  for (const result of Object.values(ledger.sessions)) {
    const share = result.shares.find((line) => line.playerId === playerId)
    if (share) sessions.push({ sessionId: result.sessionId, date: result.date, playTime: result.playTime, unsettled: result.unsettled, share })
  }
  sessions.sort((a, b) => compareSessions(b, a))

  const monthlyFeesPaid: PaidMonthlyFee[] = group.monthlyFees
    .filter((f) => Object.hasOwn(f.paidOn, playerId))
    .map((f) => ({ month: f.month, paidOn: f.paidOn[playerId]!, amount: effectiveMonthlyFee(group.monthlyFees, f.month) }))
    .sort((a, b) => newestFirst(a.month, b.month))

  const debt = ledger.debts.find((d) => d.playerId === playerId) ?? null
  return { memberships, sessions, monthlyFeesPaid, debt }
}
