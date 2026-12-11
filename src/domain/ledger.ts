// Trạng thái sổ đã tính từ dữ liệu gốc của một Nhóm (spec #1, mục "Module domain").
// Mỗi phần là một trường riêng của LedgerState; issue sau chỉ bổ sung nội dung hoặc thêm trường,
// không đổi cấu trúc các phần đã có.

import type { IsoDate, ParticipantStatus, Vnd, YearMonth } from './types'
import type { ShuttleStockState } from './shuttleStock'

export type { ShuttleStockEntry, ShuttleStockState } from './shuttleStock'

/** Kết quả tính của một Buổi chơi (issue #4). */
export interface SessionResult {
  sessionId: string
  date: IsoDate
  unsettled: boolean
  splitCount: number
  /** Tiền cầu = số quả dùng × Giá bình quân, chưa làm tròn; 0 khi Chưa chốt cầu. */
  shuttleCost: number
  /** Tiền sân + tiền cầu + tổng Chi phí chung. */
  totalCost: number
  shares: ShareLine[]
  warnings: SessionWarning[]
}

export interface ShareLine {
  playerId: string
  role: 'member' | 'guest'
  status: ParticipantStatus
  /** Phần chia đã làm tròn lên 1.000đ (gồm Chi phí riêng). */
  share: Vnd
  personalCosts: Vnd
}

export type SessionWarning = 'zeroSplitCount' | 'shuttlesExceedStock'

/** Quỹ: Số dư, dòng sổ và tóm tắt tháng (issue #6). */
export interface FundState {
  /** Số dư tính đến `asOf`. */
  balance: Vnd
  entries: LedgerEntry[]
  monthlySummaries: MonthlySummary[]
}

export type LedgerEntryKind =
  | 'monthlyFee'
  | 'guestShare'
  | 'personalCostReimbursement'
  | 'courtFee'
  | 'sharedCost'
  | 'personalCost'
  | 'shuttlePurchase'
  | 'otherTransaction'
  | 'adjustment'

export interface LedgerEntry {
  date: IsoDate
  kind: LedgerEntryKind
  /** `id` của bản ghi gốc. */
  sourceId: string
  /** Số tiền có dấu: dương là thu, âm là chi. */
  amount: Vnd
  balanceAfter: Vnd
}

export interface MonthlySummary {
  month: YearMonth
  income: Vnd
  expense: Vnd
}

/** Phí tháng của một tháng (issue #5). */
export interface MonthState {
  month: YearMonth
  /** Mức Phí tháng hiệu lực; `null` khi chưa từng đặt. */
  fee: Vnd | null
  members: { playerId: string; paidOn: IsoDate | null }[]
}

/** Công nợ của một Người chơi (issue #5). */
export interface PlayerDebt {
  playerId: string
  total: Vnd
  items: DebtItem[]
}

export type DebtItem =
  | { kind: 'monthlyFee'; month: YearMonth; amount: Vnd }
  | { kind: 'guestShare'; sessionId: string; amount: Vnd }
  | { kind: 'personalCost'; sessionId: string; amount: Vnd }

export interface LedgerState {
  /** Ngày các con số "hiện tại" được tính đến. */
  asOf: IsoDate
  shuttleStock: ShuttleStockState
  /** Buổi chơi theo `id` (issue #4; hiện để trống). */
  sessions: Record<string, SessionResult>
  /** Quỹ (issue #6; hiện mới có Số dư mở sổ, chưa có dòng sổ). */
  fund: FundState
  /** Phí tháng theo tháng (issue #5; hiện để trống). */
  months: MonthState[]
  /** Công nợ theo Người chơi (issue #5; hiện để trống). */
  debts: PlayerDebt[]
}
