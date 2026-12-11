// Trạng thái sổ đã tính từ dữ liệu gốc của một Nhóm (spec #1, mục "Module domain").
// Mỗi phần là một trường riêng của LedgerState; issue sau chỉ bổ sung nội dung hoặc thêm trường,
// không đổi cấu trúc các phần đã có.

import type { IsoDate, ParticipantStatus, SharedCost, Vnd, YearMonth } from './types'
import type { ShuttleStockState } from './shuttleStock'

export type { ShuttleStockEntry, ShuttleStockState } from './shuttleStock'

/** Kết quả tính của một Buổi chơi (issue #4). Không phụ thuộc `asOf`. */
export interface SessionResult {
  sessionId: string
  date: IsoDate
  /** Chưa chốt cầu: tiền cầu = 0, Phần chia là tạm tính. */
  unsettled: boolean
  courtFee: Vnd
  /** Số quả cầu đã dùng; `null` khi Chưa chốt cầu. */
  shuttlesUsed: number | null
  /** Giá bình quân dùng cho tiền cầu; `null` khi Chưa chốt cầu hoặc Kho cầu chưa từng có giá. */
  unitCost: number | null
  /** Tiền cầu = số quả dùng × Giá bình quân, chưa làm tròn; 0 khi Chưa chốt cầu hoặc không có giá. */
  shuttleCost: number
  sharedCosts: SharedCost[]
  /** Tổng Chi phí chung. */
  sharedCostTotal: Vnd
  /** Tiền sân + tiền cầu + tổng Chi phí chung (chưa làm tròn). */
  totalCost: number
  /** Mẫu số chia. */
  splitCount: number
  /** Phần chia của một người không có Chi phí riêng (tổng chi phí / Mẫu số chia, làm tròn lên); 0 khi Mẫu số chia bằng 0. */
  baseShare: Vnd
  /** Theo thứ tự Người tham gia trong Buổi chơi. */
  shares: ShareLine[]
  warnings: SessionWarning[]
}

/** Phần chia của một Người tham gia. */
export interface ShareLine {
  playerId: string
  /** Tư cách theo tháng của ngày Buổi chơi. */
  role: 'member' | 'guest'
  /** Ai gánh Phần chia (không kể Chi phí riêng): Quỹ với Thành viên cố định, tự trả với Khách. */
  bearer: 'fund' | 'self'
  status: ParticipantStatus
  /** Có trong Mẫu số chia (không phải Vắng, không tính). */
  inSplitCount: boolean
  /** Phần chia đã làm tròn lên 1.000đ (gồm Chi phí riêng); 0 với người không trong Mẫu số chia. */
  share: Vnd
  /** Tổng Chi phí riêng của người này. */
  personalCosts: Vnd
  /**
   * Số tiền người này phải trả cho Quỹ ở Buổi chơi này (khi Buổi chơi đã Chốt cầu):
   * Khách trong Mẫu số chia trả Phần chia; Thành viên cố định và người Vắng, không tính chỉ trả
   * tổng Chi phí riêng.
   */
  amountDue: Vnd
  /** Khách: đã trả. Thành viên cố định: đã hoàn lại Chi phí riêng. */
  paid: boolean
}

export type SessionWarning =
  | { kind: 'zeroSplitCount' }
  /** Số quả dùng vượt Kho cầu trước Buổi chơi. */
  | { kind: 'shuttlesExceedStock'; shortage: number }
  /** Đã Chốt cầu với số quả > 0 nhưng Kho cầu chưa từng có Giá bình quân: tiền cầu tính là 0. */
  | { kind: 'noAverageCost' }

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

/**
 * Phí tháng của một tháng (issue #5). `LedgerState.months` có mọi tháng từ tháng Mở sổ đến hết
 * tháng chứa `asOf` (hoặc đến tháng muộn nhất có bản ghi Phí tháng, nếu muộn hơn).
 */
export interface MonthState {
  month: YearMonth
  /** Mức Phí tháng hiệu lực; `null` khi tháng này và mọi tháng trước đó chưa từng đặt mức. */
  fee: Vnd | null
  /** Thành viên cố định của tháng, theo thứ tự Danh bạ; `paidOn` là ngày đóng, `null` khi chưa đóng. */
  members: { playerId: string; paidOn: IsoDate | null }[]
}

/** Công nợ của một Người chơi (issue #5). */
export interface PlayerDebt {
  playerId: string
  /** Tổng các khoản trong `items`, luôn > 0. */
  total: Vnd
  /** Theo thời gian: Phí tháng xếp theo đầu tháng, khoản của Buổi chơi theo ngày Buổi chơi. */
  items: DebtItem[]
}

/**
 * Một khoản Công nợ, kèm tham chiếu đến bản ghi gốc cần đánh dấu khi thu:
 * - `monthlyFee`: Phí tháng chưa đóng → `MonthlyFee` của `month`, khoá `playerId` trong `paidOn`;
 * - `guestShare`: Phần chia chưa trả của Khách → Người tham gia `playerId` của Buổi chơi `sessionId`;
 * - `personalCost`: Chi phí riêng chưa hoàn lại → Người tham gia `playerId` của Buổi chơi `sessionId`.
 */
export type DebtItem =
  | { kind: 'monthlyFee'; playerId: string; month: YearMonth; amount: Vnd }
  | { kind: 'guestShare'; playerId: string; sessionId: string; date: IsoDate; amount: Vnd }
  | { kind: 'personalCost'; playerId: string; sessionId: string; date: IsoDate; amount: Vnd }

export interface LedgerState {
  /** Ngày các con số "hiện tại" được tính đến. */
  asOf: IsoDate
  shuttleStock: ShuttleStockState
  /** Mọi Buổi chơi theo `id`, kể cả Buổi chơi sau `asOf`. */
  sessions: Record<string, SessionResult>
  /** Quỹ (issue #6; hiện mới có Số dư mở sổ, chưa có dòng sổ). */
  fund: FundState
  /** Phí tháng theo tháng, tăng dần. */
  months: MonthState[]
  /**
   * Công nợ tính đến `asOf`, theo thứ tự Danh bạ; chỉ gồm Người chơi đang nợ. Phí tháng tính đến hết
   * tháng chứa `asOf`; Buổi chơi chỉ tính khi đã Chốt cầu và có ngày ≤ `asOf`.
   */
  debts: PlayerDebt[]
}
