// Trợ giúp nhập liệu cho form Lần nhập cầu: Thủ quỹ thường nhớ giá một Ống cầu, nên form nhân ra
// Tổng tiền để Thủ quỹ xác nhận. Đây không phải quy tắc domain: dữ liệu lưu chỉ là Tổng tiền của
// Lần nhập cầu, và mọi con số của Kho cầu (Giá bình quân...) vẫn do `deriveLedger` tính từ Tổng tiền đó.
import { SHUTTLES_PER_TUBE, type ShuttlePurchase, type Vnd } from '../../domain'

export interface PurchasePrices {
  tubes: number
  looseShuttles: number
  /** Giá 1 Ống cầu; `null` khi Thủ quỹ không nhập. */
  tubePrice: Vnd | null
  /** Giá 1 quả lẻ; `null` là tính theo giá ống (giá 1 Ống cầu chia 12). */
  loosePrice: Vnd | null
}

/** Giá 1 quả lẻ khi tính theo giá ống, làm tròn đến đồng. */
export function loosePriceFromTube(tubePrice: Vnd): Vnd {
  return Math.round(tubePrice / SHUTTLES_PER_TUBE)
}

/**
 * Tổng tiền gợi ý từ giá: số Ống cầu × giá ống + số quả lẻ × giá quả lẻ, làm tròn đến đồng.
 * `null` khi thiếu giá cần dùng (hoặc không mua gì).
 */
export function totalFromPrices({ tubes, looseShuttles, tubePrice, loosePrice }: PurchasePrices): Vnd | null {
  if (tubes === 0 && looseShuttles === 0) return null
  if (tubes > 0 && tubePrice === null) return null
  let total = tubes * (tubePrice ?? 0)
  if (looseShuttles > 0) {
    if (loosePrice !== null) total += looseShuttles * loosePrice
    else if (tubePrice !== null) total += (looseShuttles * tubePrice) / SHUTTLES_PER_TUBE
    else return null
  }
  return Math.round(total)
}

/**
 * Giá 1 Ống cầu điền sẵn cho Lần nhập cầu mới: giá của Lần nhập cầu gần nhất chỉ gồm Ống cầu
 * (Tổng tiền chia số Ống cầu, làm tròn đến đồng). `null` khi chưa có Lần nhập cầu như vậy.
 */
export function lastTubePrice(purchases: readonly ShuttlePurchase[]): Vnd | null {
  const tubeOnly = purchases.filter((p) => p.tubes > 0 && p.looseShuttles === 0)
  if (tubeOnly.length === 0) return null
  const latest = tubeOnly.reduce((a, b) => (b.date > a.date || (b.date === a.date && b.createdAt > a.createdAt) ? b : a))
  return Math.round(latest.amount / latest.tubes)
}
