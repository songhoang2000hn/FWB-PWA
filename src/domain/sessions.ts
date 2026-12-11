// Mẫu số chia, tiền cầu và Phần chia của từng Buổi chơi (spec #1, Quy tắc tính; GLOSSARY mục Buổi chơi).

import type { LedgerState, SessionResult, SessionWarning, ShareLine } from './ledger'
import { isMember } from './membership'
import { deriveShuttleStock } from './shuttleStock'
import type { GroupData, IsoDate, Participant, Session, Vnd } from './types'

/** Sau mọi ngày có thật: Giá bình quân của một Buổi chơi chỉ phụ thuộc bản ghi trước nó, không phụ thuộc `asOf`. */
const END_OF_TIME: IsoDate = '9999-12-31'

export function deriveSessions(group: GroupData): Record<string, SessionResult> {
  const stockBySession = new Map<string, { unitCost: number | null; shortage: number }>()
  for (const entry of deriveShuttleStock(group, END_OF_TIME).history) {
    if (entry.kind === 'session') stockBySession.set(entry.sessionId, entry)
  }

  const results: Record<string, SessionResult> = {}
  for (const session of group.sessions) {
    results[session.id] = deriveSession(group, session, stockBySession.get(session.id))
  }
  return results
}

function deriveSession(
  group: GroupData,
  session: Session,
  stock: { unitCost: number | null; shortage: number } | undefined,
): SessionResult {
  const warnings: SessionWarning[] = []
  const used = session.shuttlesUsed
  const unitCost = used === null ? null : (stock?.unitCost ?? null)
  if (stock && stock.shortage > 0) warnings.push({ kind: 'shuttlesExceedStock', shortage: stock.shortage })
  if (used !== null && used > 0 && unitCost === null) warnings.push({ kind: 'noAverageCost' })

  const shuttleCost = used === null || unitCost === null ? 0 : used * unitCost
  const sharedCostTotal = sum(session.sharedCosts.map((c) => c.amount))
  const totalCost = session.courtFee + shuttleCost + sharedCostTotal

  const splitCount = session.participants.filter(isInSplitCount).length
  if (splitCount === 0) warnings.push({ kind: 'zeroSplitCount' })
  const perHead = splitCount > 0 ? totalCost / splitCount : 0

  const month = session.date.slice(0, 7)
  const shares = session.participants.map((p): ShareLine => {
    const role = isMember(group.memberships, p.playerId, month) ? 'member' : 'guest'
    const inSplitCount = isInSplitCount(p)
    const personalCosts = sum(p.personalCosts.map((c) => c.amount))
    const share = inSplitCount ? roundUpToThousand(perHead + personalCosts) : 0
    return {
      playerId: p.playerId,
      role,
      bearer: role === 'member' ? 'fund' : 'self',
      status: p.status,
      inSplitCount,
      share,
      personalCosts,
      amountDue: role === 'guest' && inSplitCount ? share : personalCosts,
      paid: p.paid,
    }
  })

  return {
    sessionId: session.id,
    date: session.date,
    unsettled: used === null,
    courtFee: session.courtFee,
    shuttlesUsed: used,
    unitCost,
    shuttleCost,
    sharedCosts: session.sharedCosts,
    sharedCostTotal,
    totalCost,
    splitCount,
    baseShare: splitCount > 0 ? roundUpToThousand(perHead) : 0,
    shares,
    warnings,
  }
}

function isInSplitCount(p: Participant): boolean {
  return p.status !== 'absentNotCounted'
}

/**
 * Làm tròn lên đến 1.000đ. Tiền cầu là số thực (số quả × Giá bình quân) nên tổng có thể mang nhiễu
 * dấu phẩy động, ví dụ 50000.00000000001 thay vì 50000; làm tròn lên thẳng sẽ thành 51.000đ.
 * Vì vậy trước hết làm tròn về 1/1000 đồng — phần nhỏ hơn thế chỉ có thể là nhiễu.
 */
function roundUpToThousand(amount: number): Vnd {
  const cleaned = Math.round(amount * 1000) / 1000
  return Math.ceil(cleaned / 1000) * 1000
}

function sum(amounts: number[]): number {
  return amounts.reduce((total, a) => total + a, 0)
}

/**
 * Tiền sân mặc định cho một Buổi chơi mới vào ngày `date`: Tiền sân của Buổi chơi gần nhất trước
 * ngày đó (Buổi chơi cùng ngày `date` không tính; ngày gần nhất có nhiều Buổi chơi thì lấy Buổi chơi
 * tạo sau cùng). `null` khi chưa có Buổi chơi nào trước đó.
 */
export function defaultCourtFee(sessions: readonly Session[], date: IsoDate): Vnd | null {
  let latest: Session | null = null
  for (const s of sessions) {
    if (s.date >= date) continue
    if (!latest || s.date > latest.date || (s.date === latest.date && s.createdAt > latest.createdAt)) latest = s
  }
  return latest?.courtFee ?? null
}

/**
 * Buổi chơi Chưa chốt cầu có ngày trước `ledger.asOf` (đã qua ngày mà chưa nhập số quả cầu), cũ
 * nhất trước — để nhắc Thủ quỹ Chốt cầu. Buổi chơi của chính ngày `asOf` chưa tính là quá hạn.
 */
export function unsettledPastSessions(ledger: Pick<LedgerState, 'asOf' | 'sessions'>): SessionResult[] {
  return Object.values(ledger.sessions)
    .filter((s) => s.unsettled && s.date < ledger.asOf)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
