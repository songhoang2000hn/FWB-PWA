import { todayInVietnam } from './dates'
import { deriveDebts } from './debts'
import type { LedgerState } from './ledger'
import { deriveMonths } from './monthlyFees'
import { deriveSessions } from './sessions'
import { deriveShuttleStock } from './shuttleStock'
import type { GroupData, IsoDate } from './types'

/**
 * Tính trạng thái sổ của một Nhóm từ toàn bộ dữ liệu gốc (ADR 0001).
 * `asOf` là ngày các con số "hiện tại" được tính đến; mặc định hôm nay theo giờ Việt Nam.
 */
export function deriveLedger(group: GroupData, asOf: IsoDate = todayInVietnam()): LedgerState {
  const sessions = deriveSessions(group)
  const months = deriveMonths(group, asOf)
  return {
    asOf,
    shuttleStock: deriveShuttleStock(group, asOf),
    sessions,
    // Tạm thời: Số dư mới là Số dư mở sổ; dòng sổ và tóm tắt tháng do issue #6 bổ sung.
    fund: { balance: group.opening.balance, entries: [], monthlySummaries: [] },
    months,
    debts: deriveDebts(group, months, sessions, asOf),
  }
}
