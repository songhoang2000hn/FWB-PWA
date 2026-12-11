// Chữ hiển thị dùng chung cho Kho cầu (theo GLOSSARY). Số quả quy ra Ống cầu: `formatTubes` trong `ui`.
import type { ShuttlePurchase } from '../../domain'
import { formatNumber, formatVnd } from '../../ui'

/** Giá bình quân một quả, làm tròn đến đồng khi hiển thị: `27.083đ/quả`; chưa có giá thì nói rõ. */
/** `Giá bình quân 27.083đ/quả`, hoặc `chưa có Giá bình quân`. */
export function averageCostLabel(averageCost: number | null): string {
  return averageCost === null ? 'chưa có Giá bình quân' : `Giá bình quân ${averageCostText(averageCost)}`
}

export function averageCostText(averageCost: number | null): string {
  return averageCost === null ? 'chưa có Giá bình quân' : `${formatVnd(averageCost)}/quả`
}

/** Số cầu của một Lần nhập cầu: `2 ống`, `2 ống + 6 quả lẻ`, `6 quả lẻ`. */
export function purchaseQuantityText({ tubes, looseShuttles }: Pick<ShuttlePurchase, 'tubes' | 'looseShuttles'>): string {
  const parts = []
  if (tubes > 0 || looseShuttles === 0) parts.push(`${formatNumber(tubes)} ống`)
  if (looseShuttles > 0) parts.push(`${formatNumber(looseShuttles)} quả lẻ`)
  return parts.join(' + ')
}

/** Số quả thay đổi trong Kho cầu, luôn có dấu: `+24 quả`, `−6 quả`. */
export function stockChangeText(change: number): string {
  return change > 0 ? `+${formatNumber(change)} quả` : `${formatNumber(change)} quả`
}
