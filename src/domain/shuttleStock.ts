// Kho cầu và Giá bình quân gia quyền di động (spec #1, Quy tắc tính; ADR 0002, 0003).
//
// Kho cầu được giữ dưới dạng (số quả, Giá bình quân) thay vì (số quả, tổng giá trị). Hai cách tương
// đương về toán học: tổng giá trị = số quả × Giá bình quân, và Buổi chơi trừ số quả × Giá bình quân
// nên không đổi Giá bình quân. Giữ Giá bình quân trực tiếp thì Buổi chơi chỉ trừ số quả nguyên,
// không có phép trừ số thực lặp đi lặp lại; sai số làm tròn chỉ phát sinh một lần ở mỗi Lần nhập
// cầu và không tích luỹ qua các Buổi chơi.

import { compareEvents, type OrderedEvent } from './eventOrder'
import type { GroupData, IsoDate, Session, ShuttlePurchase, Vnd } from './types'

export const SHUTTLES_PER_TUBE = 12

/**
 * Quy số quả ra Ống cầu và quả lẻ, ví dụ 30 → 2 Ống cầu + 6 quả. Số âm (Kho cầu âm) cho cả hai phần
 * mang dấu âm: −14 → −1 Ống cầu − 2 quả.
 */
export function splitIntoTubes(count: number): { tubes: number; looseShuttles: number } {
  const tubes = Math.trunc(count / SHUTTLES_PER_TUBE)
  // `+ 0` đổi −0 thành 0.
  return { tubes: tubes + 0, looseShuttles: count - tubes * SHUTTLES_PER_TUBE + 0 }
}

export type ShuttleStockEntry =
  | {
      kind: 'opening'
      date: IsoDate
      change: number
      count: number
      averageCost: number | null
    }
  | {
      kind: 'purchase'
      purchaseId: string
      date: IsoDate
      /** Số quả nhập (Ống cầu × 12 + quả lẻ). */
      change: number
      /** Tổng tiền của Lần nhập cầu. */
      amount: Vnd
      count: number
      averageCost: number | null
    }
  | {
      kind: 'session'
      sessionId: string
      date: IsoDate
      /** Số quả dùng, mang dấu âm. */
      change: number
      count: number
      averageCost: number | null
      /** Giá bình quân dùng để tính tiền cầu của Buổi chơi này; `null` khi Kho cầu chưa từng có giá. */
      unitCost: number | null
      /** Số quả dùng vượt quá Kho cầu trước Buổi chơi; lớn hơn 0 là cảnh báo dùng quá Kho cầu. */
      shortage: number
    }

export interface ShuttleStockState {
  /** Số quả hiện có; âm khi Buổi chơi đã dùng nhiều hơn số đã nhập. */
  count: number
  /** Giá bình quân một quả (số thực, chưa làm tròn); `null` khi Kho cầu chưa từng có giá. */
  averageCost: number | null
  /** Tồn kho sau Mở sổ, sau mỗi Lần nhập cầu và mỗi Buổi chơi đã Chốt cầu, theo thứ tự ADR 0003. */
  history: ShuttleStockEntry[]
}

type StockEvent =
  | (OrderedEvent & { group: 'shuttlePurchase'; purchase: ShuttlePurchase })
  | (OrderedEvent & { group: 'session'; session: Session & { shuttlesUsed: number } })

function isSettled(session: Session): session is Session & { shuttlesUsed: number } {
  return session.shuttlesUsed !== null
}

export function deriveShuttleStock(group: GroupData, asOf: IsoDate): ShuttleStockState {
  const { opening } = group
  const events: StockEvent[] = [
    ...group.shuttlePurchases.map((purchase) => ({ ...eventKey(purchase), group: 'shuttlePurchase' as const, purchase })),
    ...group.sessions.filter(isSettled).map((session) => ({ ...eventKey(session), group: 'session' as const, session })),
  ]
    .filter((event) => event.date <= asOf)
    .sort(compareEvents)

  let count = opening.shuttleCount
  let averageCost = count > 0 ? opening.shuttleValue / count : null
  const history: ShuttleStockEntry[] = [
    { kind: 'opening', date: opening.date, change: count, count, averageCost },
  ]

  for (const event of events) {
    if (event.group === 'shuttlePurchase') {
      const { purchase } = event
      const quantity = purchase.tubes * SHUTTLES_PER_TUBE + purchase.looseShuttles
      if (quantity > 0) {
        // Kho cầu về 0 hoặc âm: số cầu thiếu đã được tính tiền theo giá cũ ở các Buổi chơi trước,
        // nên Giá bình quân bắt đầu lại từ giá của Lần nhập cầu này (ADR 0006).
        averageCost =
          count <= 0 || averageCost === null
            ? purchase.amount / quantity
            : (count * averageCost + purchase.amount) / (count + quantity)
      }
      count += quantity
      history.push({
        kind: 'purchase',
        purchaseId: purchase.id,
        date: purchase.date,
        change: quantity,
        amount: purchase.amount,
        count,
        averageCost,
      })
    } else {
      const { session } = event
      const used = session.shuttlesUsed
      const shortage = Math.max(0, used - Math.max(0, count))
      count -= used
      history.push({
        kind: 'session',
        sessionId: session.id,
        date: session.date,
        change: -used,
        count,
        averageCost,
        unitCost: averageCost,
        shortage,
      })
    }
  }

  return { count, averageCost, history }
}

function eventKey(record: { id: string; createdAt: number; date: IsoDate }) {
  return { id: record.id, createdAt: record.createdAt, date: record.date }
}
