// Phí tháng theo tháng (spec #1, Quy tắc tính: "Phí tháng"; GLOSSARY: Phí tháng, Kỳ thành viên).

import { monthsBetween } from './dates'
import type { MonthState } from './ledger'
import { membersInMonth } from './membership'
import type { GroupData, IsoDate, MonthlyFee, Vnd, YearMonth } from './types'

/**
 * Mức Phí tháng hiệu lực của tháng `month`: mức được đặt cho tháng đó, nếu không có thì mức của
 * tháng gần nhất trước đó có đặt mức. `null` khi tháng đó và mọi tháng trước đó chưa từng đặt mức.
 */
export function effectiveMonthlyFee(monthlyFees: readonly MonthlyFee[], month: YearMonth): Vnd | null {
  let latest: MonthlyFee | null = null
  for (const fee of monthlyFees) {
    if (fee.amount === null || fee.month > month) continue
    if (!latest || fee.month > latest.month) latest = fee
  }
  return latest?.amount ?? null
}

/**
 * Phí tháng của mọi tháng từ tháng Mở sổ đến hết tháng chứa `asOf`, kéo dài đến tháng muộn nhất có
 * bản ghi Phí tháng nếu tháng đó muộn hơn (Thủ quỹ thu trước). Trước tháng Mở sổ không có Phí tháng.
 */
export function deriveMonths(group: GroupData, asOf: IsoDate): MonthState[] {
  const latestRecorded = group.monthlyFees.reduce((max, f) => (f.month > max ? f.month : max), asOf.slice(0, 7))
  return monthsBetween(group.opening.date.slice(0, 7), latestRecorded).map((month) => {
    const paidOn = group.monthlyFees.find((f) => f.month === month)?.paidOn ?? {}
    return {
      month,
      fee: effectiveMonthlyFee(group.monthlyFees, month),
      members: membersInMonth(group, month).map((playerId) => ({ playerId, paidOn: paidOn[playerId] ?? null })),
    }
  })
}
