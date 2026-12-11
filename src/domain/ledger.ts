// Trạng thái sổ đã tính từ dữ liệu gốc của một Nhóm (spec #1, mục "Module domain").
// Mỗi phần là một trường riêng của LedgerState; issue sau chỉ bổ sung nội dung hoặc thêm trường,
// không đổi cấu trúc các phần đã có.

import type { IsoDate, ParticipantStatus, PlayTime, SharedCost, Vnd, YearMonth } from './types'
import type { ShuttleStockState } from './shuttleStock'

export type { ShuttleStockEntry, ShuttleStockState } from './shuttleStock'

/** Kết quả tính của một Buổi chơi (issue #4). Không phụ thuộc `asOf`. */
export interface SessionResult {
  sessionId: string
  date: IsoDate
  playTime: PlayTime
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
  /** Có trong Mẫu số chia (không phải Vắng, miễn). */
  inSplitCount: boolean
  /** Phần chia đã làm tròn lên 1.000đ (gồm Chi phí riêng); 0 với người không trong Mẫu số chia. */
  share: Vnd
  /** Tổng Chi phí riêng của người này. */
  personalCosts: Vnd
  /**
   * Số tiền người này phải trả cho Quỹ ở Buổi chơi này (khi Buổi chơi đã Chốt cầu):
   * Khách trong Mẫu số chia trả Phần chia; Thành viên cố định và người Vắng, miễn chỉ trả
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

/** Quỹ: Số dư, dòng sổ và tóm tắt tháng (issue #6). Chỉ gồm các bản ghi có ngày ≤ `asOf`. */
export interface FundState {
  /** Số dư hiện tại: Số dư sau dòng sổ cuối cùng có ngày ≤ `asOf` (Số dư mở sổ nếu chưa có dòng nào). */
  balance: Vnd
  /** Dòng sổ theo thứ tự ADR 0003, đến hết ngày `asOf`. */
  entries: LedgerEntry[]
  /** Mọi tháng từ tháng Mở sổ đến hết tháng chứa `asOf`, tăng dần; rỗng khi `asOf` trước tháng Mở sổ. */
  monthlySummaries: MonthlySummary[]
  /** Bất thường trong dữ liệu gốc làm dòng sổ khác điều Thủ quỹ có thể nghĩ. Không phụ thuộc `asOf`. */
  warnings: FundWarning[]
}

/**
 * Một dòng sổ của Quỹ (tiền mặt). `sourceId` là `id` của bản ghi gốc; loại bản ghi suy ra từ `kind`:
 * - `monthlyFee`: Phí tháng đã đóng, theo ngày đóng → `MonthlyFee` (`month`, khoá `playerId` trong `paidOn`);
 * - `guestShare`: Khách đã trả Phần chia → Người tham gia `playerId` của Buổi chơi `sourceId`;
 * - `personalCostReimbursement`: hoàn lại Chi phí riêng (Thành viên cố định, hoặc Khách Vắng, miễn)
 *   → Người tham gia `playerId` của Buổi chơi `sourceId`;
 * - `sessionExpense`: chi của Buổi chơi `sourceId` (Tiền sân + Chi phí chung + Chi phí riêng), một dòng
 *   mỗi Buổi chơi, kể cả Chưa chốt cầu (ADR 0004); không bao giờ gồm tiền cầu (ADR 0002);
 * - `shuttlePurchase`: Lần nhập cầu; `otherTransaction`: Giao dịch khác; `adjustment`: Điều chỉnh.
 */
export type LedgerEntry = LedgerEntryBase &
  (
    | { kind: 'monthlyFee'; month: YearMonth; playerId: string }
    | { kind: 'guestShare'; playerId: string }
    | { kind: 'personalCostReimbursement'; playerId: string }
    | { kind: 'sessionExpense'; courtFee: Vnd; sharedCost: Vnd; personalCost: Vnd }
    | { kind: 'shuttlePurchase' }
    | { kind: 'otherTransaction'; description: string }
    | { kind: 'adjustment' }
  )

export type LedgerEntryKind = LedgerEntry['kind']

interface LedgerEntryBase {
  date: IsoDate
  sourceId: string
  /** Số tiền có dấu: dương là thu, âm là chi. Không bao giờ bằng 0 (khoản 0đ không thành dòng sổ). */
  amount: Vnd
  /** Số dư sau dòng này. */
  balanceAfter: Vnd
}

/** Tóm tắt thu/chi của một tháng, tính trên các dòng sổ có ngày ≤ `asOf`. */
export interface MonthlySummary {
  month: YearMonth
  /** Tổng thu (≥ 0). */
  income: Vnd
  /** Tổng chi (≥ 0). */
  expense: Vnd
  /** Chênh lệch: thu − chi. */
  net: Vnd
  /** Số dư cuối tháng (với tháng chứa `asOf`: Số dư đến hết ngày `asOf`). */
  closingBalance: Vnd
}

/**
 * - `monthlyFeePaidByNonMember`: Phí tháng được đánh dấu đã đóng cho người không phải Thành viên cố
 *   định của tháng đó (ví dụ Kỳ thành viên bị sửa sau khi đã thu). Vẫn ghi là khoản thu, vì Số dư phản
 *   ánh tiền mặt đã ghi nhận.
 * - `monthlyFeePaidWithoutFee`: Phí tháng được đánh dấu đã đóng nhưng tháng đó chưa có mức Phí tháng
 *   hiệu lực; không sinh khoản thu vì không biết số tiền.
 */
export type FundWarning =
  | { kind: 'monthlyFeePaidByNonMember'; month: YearMonth; playerId: string }
  | { kind: 'monthlyFeePaidWithoutFee'; month: YearMonth; playerId: string }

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
  /** Quỹ: Số dư, dòng sổ và tóm tắt tháng, tính đến `asOf`. */
  fund: FundState
  /** Phí tháng theo tháng, tăng dần. */
  months: MonthState[]
  /**
   * Công nợ tính đến `asOf`, theo thứ tự Danh bạ; chỉ gồm Người chơi đang nợ. Phí tháng tính đến hết
   * tháng chứa `asOf`; Buổi chơi chỉ tính khi đã Chốt cầu và có ngày ≤ `asOf`.
   */
  debts: PlayerDebt[]
}
