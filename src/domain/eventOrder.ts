// Thứ tự duyệt dữ liệu gốc (ADR 0003): theo ngày; trong cùng một ngày
// Mở sổ → Lần nhập cầu → Buổi chơi → các khoản khác (Phí tháng, Giao dịch khác, Điều chỉnh),
// rồi theo thời điểm tạo bản ghi. Mở sổ luôn là điểm khởi đầu nên không cần xếp.

import type { CreatedAt, IsoDate } from './types'

export type EventGroup = 'shuttlePurchase' | 'session' | 'other'

const GROUP_RANK: Record<EventGroup, number> = { shuttlePurchase: 0, session: 1, other: 2 }

export interface OrderedEvent {
  date: IsoDate
  group: EventGroup
  createdAt: CreatedAt
  /** Phân xử cuối cùng để thứ tự luôn xác định, kể cả khi trùng thời điểm tạo. */
  id: string
}

export function compareEvents(a: OrderedEvent, b: OrderedEvent): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.group !== b.group) return GROUP_RANK[a.group] - GROUP_RANK[b.group]
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}
