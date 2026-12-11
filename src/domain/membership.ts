// Kỳ thành viên và tư cách theo tháng (spec #1, Quy tắc tính: "Tư cách theo tháng").

import type { Membership, YearMonth } from './types'

/**
 * Người chơi có phải Thành viên cố định trong tháng `month` không: có một Kỳ thành viên với
 * tháng bắt đầu ≤ `month` và (còn mở hoặc tháng kết thúc ≥ `month`). Ngược lại là Khách.
 */
export function isMember(memberships: readonly Membership[], playerId: string, month: YearMonth): boolean {
  return memberships.some(
    (m) => m.playerId === playerId && m.startMonth <= month && (m.endMonth === null || m.endMonth >= month),
  )
}
