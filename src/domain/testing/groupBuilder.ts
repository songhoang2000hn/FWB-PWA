// Builder dữ liệu gốc cho test của module domain. Chỉ dùng trong test, không export ra ngoài module.
//
// Ví dụ:
//   const group = aGroup({ date: '2026-01-01', shuttleCount: 24, shuttleValue: 480_000 })
//     .purchase({ date: '2026-01-05', tubes: 2, amount: 600_000 })
//     .session({ date: '2026-01-06', shuttlesUsed: 10, participants: [present('An'), absentCounted('Bình')] })
//     .build()
//
// Mỗi bản ghi tự có `id` (theo loại: `purchase-1`, `session-2`...) và `createdAt` tăng dần theo
// thứ tự gọi; truyền `id` hoặc `createdAt` để ghi đè. `build()` trả bản sao, nên có thể dựng tiếp
// (sửa, xoá) rồi `build()` lần nữa để so sánh trước/sau.

import type {
  Adjustment,
  CreatedAt,
  GroupData,
  IsoDate,
  Membership,
  MonthlyFee,
  Opening,
  OtherTransaction,
  Participant,
  PersonalCost,
  Player,
  PlayTime,
  Session,
  SharedCost,
  ShuttlePurchase,
  Vnd,
  YearMonth,
} from '../types'
import { DEFAULT_PLAY_TIME } from '../playTime'

const CLOCK_START = Date.UTC(2026, 0, 1)

type RecordOverrides = { id?: string; createdAt?: CreatedAt }

type CostInput = { description: string; amount: Vnd; id?: string }

type ParticipantOptions = { personalCosts?: CostInput[]; paid?: boolean }

export type SessionInput = RecordOverrides & {
  date: IsoDate
  /** Bỏ trống là 18:30–20:30. */
  playTime?: PlayTime
  courtFee?: Vnd
  /** Bỏ trống hoặc `null` là Chưa chốt cầu. */
  shuttlesUsed?: number | null
  sharedCosts?: CostInput[]
  participants?: Participant[]
}

export type PurchaseInput = RecordOverrides & {
  date: IsoDate
  tubes: number
  looseShuttles?: number
  amount: Vnd
}

let costSeq = 0
function toCosts(inputs: CostInput[] | undefined): SharedCost[] | PersonalCost[] {
  return (inputs ?? []).map((c) => ({ id: c.id ?? `cost-${++costSeq}`, description: c.description, amount: c.amount }))
}

function participant(playerId: string, status: Participant['status'], options: ParticipantOptions = {}): Participant {
  return { playerId, status, personalCosts: toCosts(options.personalCosts), paid: options.paid ?? false }
}

/** Người tham gia có mặt. */
export const present = (playerId: string, options?: ParticipantOptions) => participant(playerId, 'present', options)

/** Vắng, tính (Thành viên cố định hoặc Khách). */
export const absentCounted = (playerId: string, options?: ParticipantOptions) =>
  participant(playerId, 'absentCounted', options)

/** Vắng, miễn. */
export const absentNotCounted = (playerId: string, options?: ParticipantOptions) =>
  participant(playerId, 'absentNotCounted', options)

export class GroupBuilder {
  private data: GroupData
  private clock = CLOCK_START
  private counters = new Map<string, number>()

  constructor(opening: Opening) {
    this.data = {
      opening,
      players: [],
      memberships: [],
      monthlyFees: [],
      sessions: [],
      shuttlePurchases: [],
      otherTransactions: [],
      adjustments: [],
    }
  }

  private base(kind: string, overrides: RecordOverrides) {
    const n = (this.counters.get(kind) ?? 0) + 1
    this.counters.set(kind, n)
    this.clock += 1000
    return { id: overrides.id ?? `${kind}-${n}`, createdAt: overrides.createdAt ?? this.clock }
  }

  /** Thêm Người chơi vào Danh bạ; `id` mặc định là tên. */
  player(name: string, overrides: RecordOverrides & { note?: string; accountId?: string } = {}): this {
    const record: Player = { ...this.base('player', overrides), name }
    if (overrides.id === undefined) record.id = name
    if (overrides.note !== undefined) record.note = overrides.note
    if (overrides.accountId !== undefined) record.accountId = overrides.accountId
    this.data.players.push(record)
    return this
  }

  /** Thêm Kỳ thành viên từ tháng `startMonth` đến hết `endMonth` (bỏ trống: còn mở). */
  membership(playerId: string, startMonth: YearMonth, endMonth: YearMonth | null = null, overrides: RecordOverrides = {}): this {
    const record: Membership = { ...this.base('membership', overrides), playerId, startMonth, endMonth }
    this.data.memberships.push(record)
    return this
  }

  /** Thêm Người chơi kèm một Kỳ thành viên. */
  member(name: string, startMonth: YearMonth, endMonth: YearMonth | null = null): this {
    return this.player(name).membership(name, startMonth, endMonth)
  }

  monthlyFee(month: YearMonth, amount: Vnd | null, paidOn: Record<string, IsoDate> = {}, overrides: RecordOverrides = {}): this {
    const record: MonthlyFee = { ...this.base('monthlyFee', { id: month, ...overrides }), month, amount, paidOn }
    this.data.monthlyFees.push(record)
    return this
  }

  purchase(input: PurchaseInput): this {
    const record: ShuttlePurchase = {
      ...this.base('purchase', input),
      date: input.date,
      tubes: input.tubes,
      looseShuttles: input.looseShuttles ?? 0,
      amount: input.amount,
    }
    this.data.shuttlePurchases.push(record)
    return this
  }

  session(input: SessionInput): this {
    const record: Session = {
      ...this.base('session', input),
      date: input.date,
      playTime: input.playTime ?? DEFAULT_PLAY_TIME,
      courtFee: input.courtFee ?? 0,
      shuttlesUsed: input.shuttlesUsed ?? null,
      sharedCosts: toCosts(input.sharedCosts),
      participants: input.participants ?? [],
    }
    this.data.sessions.push(record)
    return this
  }

  income(input: RecordOverrides & { date: IsoDate; amount: Vnd; description?: string }): this {
    return this.otherTransaction('income', input)
  }

  expense(input: RecordOverrides & { date: IsoDate; amount: Vnd; description?: string }): this {
    return this.otherTransaction('expense', input)
  }

  private otherTransaction(
    direction: OtherTransaction['direction'],
    input: RecordOverrides & { date: IsoDate; amount: Vnd; description?: string },
  ): this {
    const record: OtherTransaction = {
      ...this.base('transaction', input),
      date: input.date,
      direction,
      description: input.description ?? (direction === 'income' ? 'Khoản thu' : 'Khoản chi'),
      amount: input.amount,
    }
    this.data.otherTransactions.push(record)
    return this
  }

  adjustment(input: RecordOverrides & { date: IsoDate; amount: Vnd; note?: string }): this {
    const record: Adjustment = { ...this.base('adjustment', input), date: input.date, amount: input.amount }
    if (input.note !== undefined) record.note = input.note
    this.data.adjustments.push(record)
    return this
  }

  /** Sửa Lần nhập cầu đã có (giữ `id` và `createdAt`). */
  updatePurchase(id: string, patch: Partial<Omit<ShuttlePurchase, 'id' | 'createdAt'>>): this {
    this.data.shuttlePurchases = replaceById(this.data.shuttlePurchases, id, patch)
    return this
  }

  removePurchase(id: string): this {
    this.data.shuttlePurchases = removeById(this.data.shuttlePurchases, id)
    return this
  }

  /** Sửa Buổi chơi đã có (giữ `id` và `createdAt`). */
  updateSession(id: string, patch: Partial<Omit<Session, 'id' | 'createdAt'>>): this {
    this.data.sessions = replaceById(this.data.sessions, id, patch)
    return this
  }

  removeSession(id: string): this {
    this.data.sessions = removeById(this.data.sessions, id)
    return this
  }

  build(): GroupData {
    return structuredClone(this.data)
  }
}

function replaceById<T extends { id: string }>(records: T[], id: string, patch: NoInfer<Partial<T>>): T[] {
  if (!records.some((r) => r.id === id)) throw new Error(`Không có bản ghi ${id}`)
  return records.map((r) => (r.id === id ? { ...r, ...patch } : r))
}

function removeById<T extends { id: string }>(records: T[], id: string): T[] {
  if (!records.some((r) => r.id === id)) throw new Error(`Không có bản ghi ${id}`)
  return records.filter((r) => r.id !== id)
}

/** Dựng một Nhóm vừa Mở sổ. Mặc định: Mở sổ ngày 2026-01-01, Số dư 0, Kho cầu rỗng. */
export function aGroup(opening: Partial<Opening> = {}): GroupBuilder {
  return new GroupBuilder({ date: '2026-01-01', balance: 0, shuttleCount: 0, shuttleValue: 0, ...opening })
}
