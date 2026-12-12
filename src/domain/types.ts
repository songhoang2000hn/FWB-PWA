// Dữ liệu gốc của một Nhóm, đúng như lưu trong Firestore (spec #1, mục "Mô hình dữ liệu Firestore").
// Chỉ có dữ liệu gốc: Số dư, Kho cầu, Giá bình quân, Phần chia, Công nợ luôn được tính lại (ADR 0001).

/** Số tiền nguyên VND. Không dùng số thực cho số tiền đã lưu. */
export type Vnd = number

/** Ngày theo giờ Việt Nam, dạng `YYYY-MM-DD`. */
export type IsoDate = string

/** Tháng, dạng `YYYY-MM`. */
export type YearMonth = string

/** Giờ trong ngày, dạng `HH:mm` (24 giờ); phút là 00, 15, 30 hoặc 45. */
export type ClockTime = string

/**
 * Thời điểm tạo bản ghi, mili giây kể từ epoch (lớp dữ liệu đổi từ Timestamp của Firestore).
 * Dùng để sắp thứ tự các bản ghi cùng ngày, cùng loại (ADR 0003).
 */
export type CreatedAt = number

/** Phần chung của mọi bản ghi gốc nằm trong một subcollection. */
export interface SourceRecord {
  id: string
  createdAt: CreatedAt
}

/** Mở sổ: điểm khởi đầu của Quỹ và Kho cầu, không phải khoản thu hay chi. Nằm trong tài liệu Nhóm. */
export interface Opening {
  date: IsoDate
  /** Số dư mở sổ. */
  balance: Vnd
  /** Số quả cầu tồn kho ban đầu. */
  shuttleCount: number
  /** Tổng giá trị số cầu tồn kho ban đầu. */
  shuttleValue: Vnd
}

/** Người chơi trong Danh bạ. */
export interface Player extends SourceRecord {
  name: string
  note?: string
  /**
   * Liên kết: uid của Tài khoản gắn với Người chơi này; không có là chưa Liên kết. Trong một Nhóm, mỗi uid
   * Liên kết với nhiều nhất một Người chơi (`linkedPlayer`).
   */
  accountId?: string
}

/** Kỳ thành viên: khoảng tháng liên tục, tính cả tháng bắt đầu và tháng kết thúc. */
export interface Membership extends SourceRecord {
  playerId: string
  startMonth: YearMonth
  /** Tháng cuối cùng (Rời nhóm từ cuối tháng này); `null` khi Kỳ thành viên còn mở. */
  endMonth: YearMonth | null
}

/** Phí tháng: một bản ghi mỗi tháng, `id` thường chính là tháng. */
export interface MonthlyFee extends SourceRecord {
  month: YearMonth
  /** Mức Phí tháng được đặt cho tháng này; `null` thì lấy theo tháng gần nhất trước đó. */
  amount: Vnd | null
  /** Người chơi đã đóng → ngày đóng. Không có trong map nghĩa là chưa đóng. */
  paidOn: Record<string, IsoDate>
}

/** Khoản chi của Buổi chơi do Quỹ trả, chia đều trong Mẫu số chia. */
export interface SharedCost {
  id: string
  description: string
  amount: Vnd
}

/** Khoản Quỹ trả hộ cho đúng một Người tham gia. */
export interface PersonalCost {
  id: string
  description: string
  amount: Vnd
}

/**
 * Trạng thái của Người tham gia. Tư cách (Thành viên cố định hay Khách) không lưu ở đây mà suy ra
 * từ Kỳ thành viên theo tháng của Buổi chơi, nên:
 * - `absentCounted` là "Vắng, tính": vắng nhưng vẫn trong Mẫu số chia (Thành viên cố định: Quỹ gánh; Khách: vẫn trả);
 * - `absentNotCounted` là "Vắng, miễn": không trong Mẫu số chia.
 */
export type ParticipantStatus = 'present' | 'absentCounted' | 'absentNotCounted'

export interface Participant {
  playerId: string
  status: ParticipantStatus
  personalCosts: PersonalCost[]
  /**
   * Khách: đã trả Phần chia. Thành viên cố định: đã hoàn lại Chi phí riêng.
   * Chỉ có nghĩa khi Buổi chơi đã Chốt cầu (với Khách).
   */
  paid: boolean
}

/** Giờ chơi: giờ bắt đầu và kết thúc trong ngày của Buổi chơi; `end` sau `start`. */
export interface PlayTime {
  start: ClockTime
  end: ClockTime
}

export interface Session extends SourceRecord {
  date: IsoDate
  /** Giờ chơi. Không ảnh hưởng Tiền sân hay Phần chia. */
  playTime: PlayTime
  courtFee: Vnd
  /** Số quả cầu đã dùng; `null` khi Chưa chốt cầu. */
  shuttlesUsed: number | null
  sharedCosts: SharedCost[]
  participants: Participant[]
}

export interface ShuttlePurchase extends SourceRecord {
  date: IsoDate
  /** Số Ống cầu (12 quả mỗi ống). */
  tubes: number
  /** Số quả lẻ, ngoài các Ống cầu. */
  looseShuttles: number
  /** Tổng tiền Quỹ chi cho Lần nhập cầu này. */
  amount: Vnd
}

export interface OtherTransaction extends SourceRecord {
  date: IsoDate
  direction: 'income' | 'expense'
  description: string
  /** Số tiền dương; chiều thu/chi nằm ở `direction`. */
  amount: Vnd
}

/** Điều chỉnh sinh ra từ Kiểm quỹ. */
export interface Adjustment extends SourceRecord {
  date: IsoDate
  /** Số tiền có dấu: dương là thu, âm là chi. */
  amount: Vnd
  note?: string
}

/** Toàn bộ dữ liệu gốc của một Nhóm — đầu vào của `deriveLedger`. */
export interface GroupData {
  opening: Opening
  players: Player[]
  memberships: Membership[]
  monthlyFees: MonthlyFee[]
  sessions: Session[]
  shuttlePurchases: ShuttlePurchase[]
  otherTransactions: OtherTransaction[]
  adjustments: Adjustment[]
}
