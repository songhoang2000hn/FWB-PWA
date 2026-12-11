// Công nợ theo Người chơi (spec #1, Quy tắc tính: "Công nợ"; GLOSSARY: Công nợ, Chưa chốt cầu).

import type { DebtItem, MonthState, PlayerDebt, SessionResult } from './ledger'
import type { GroupData, IsoDate } from './types'

/**
 * Công nợ tính đến `asOf`:
 * - Phí tháng chưa đóng của các tháng đến hết tháng chứa `asOf` (chỉ tháng đã có mức Phí tháng > 0);
 * - ở Buổi chơi đã Chốt cầu có ngày ≤ `asOf`: Phần chia chưa trả của Khách trong Mẫu số chia, và
 *   Chi phí riêng chưa hoàn lại của những người còn lại (Thành viên cố định, Khách Vắng, không trả).
 * Buổi chơi Chưa chốt cầu không sinh Công nợ.
 */
export function deriveDebts(
  group: GroupData,
  months: readonly MonthState[],
  sessions: Record<string, SessionResult>,
  asOf: IsoDate,
): PlayerDebt[] {
  const items: DebtItem[] = []
  const lastMonth = asOf.slice(0, 7)

  for (const { month, fee, members } of months) {
    if (month > lastMonth || fee === null || fee <= 0) continue
    for (const { playerId, paidOn } of members) {
      if (paidOn === null) items.push({ kind: 'monthlyFee', playerId, month, amount: fee })
    }
  }

  const settled = Object.values(sessions)
    .filter((s) => !s.unsettled && s.date <= asOf)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  for (const session of settled) {
    for (const line of session.shares) {
      if (line.paid || line.amountDue <= 0) continue
      const kind = line.role === 'guest' && line.inSplitCount ? 'guestShare' : 'personalCost'
      items.push({ kind, playerId: line.playerId, sessionId: session.sessionId, date: session.date, amount: line.amountDue })
    }
  }

  // Theo thời gian: Phí tháng xếp theo đầu tháng, trước Buổi chơi cùng ngày đầu tháng (sort ổn định).
  items.sort((a, b) => {
    const da = sortDate(a)
    const db = sortDate(b)
    return da < db ? -1 : da > db ? 1 : 0
  })

  const byPlayer = new Map<string, PlayerDebt>()
  for (const item of items) {
    const debt = byPlayer.get(item.playerId) ?? { playerId: item.playerId, total: 0, items: [] }
    debt.total += item.amount
    debt.items.push(item)
    byPlayer.set(item.playerId, debt)
  }

  // Theo thứ tự Danh bạ; Người chơi không có trong Danh bạ (dữ liệu lỗi) xếp cuối.
  const rosterIndex = new Map(group.players.map((p, i) => [p.id, i]))
  const rank = (id: string) => rosterIndex.get(id) ?? Number.MAX_SAFE_INTEGER
  return [...byPlayer.values()].sort((a, b) => rank(a.playerId) - rank(b.playerId))
}

function sortDate(item: DebtItem): IsoDate {
  return item.kind === 'monthlyFee' ? `${item.month}-01` : item.date
}
