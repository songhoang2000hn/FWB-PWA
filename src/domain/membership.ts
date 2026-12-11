// Kỳ thành viên và tư cách theo tháng (spec #1, Quy tắc tính: "Tư cách theo tháng").

import type { GroupData, IsoDate, Membership, Participant, YearMonth } from './types'

/**
 * Người chơi có phải Thành viên cố định trong tháng `month` không: có một Kỳ thành viên với
 * tháng bắt đầu ≤ `month` và (còn mở hoặc tháng kết thúc ≥ `month`). Ngược lại là Khách.
 */
export function isMember(memberships: readonly Membership[], playerId: string, month: YearMonth): boolean {
  return memberships.some(
    (m) => m.playerId === playerId && m.startMonth <= month && (m.endMonth === null || m.endMonth >= month),
  )
}

/** Kỳ thành viên đang định lưu (mới hoặc sửa); có `id` khi sửa một Kỳ thành viên đã có. */
export type MembershipCandidate = Pick<Membership, 'playerId' | 'startMonth' | 'endMonth'> & { id?: string }

/**
 * Các Kỳ thành viên của cùng Người chơi chồng lấn với `candidate` (có chung ít nhất một tháng).
 * Khi sửa, Kỳ thành viên cùng `id` với `candidate` không được so. Rỗng nghĩa là lưu được.
 */
export function overlappingMemberships(
  memberships: readonly Membership[],
  candidate: MembershipCandidate,
): Membership[] {
  return memberships.filter(
    (m) =>
      m.playerId === candidate.playerId &&
      m.id !== candidate.id &&
      m.startMonth <= (candidate.endMonth ?? '9999-12') &&
      candidate.startMonth <= (m.endMonth ?? '9999-12'),
  )
}

/** Các Người chơi là Thành viên cố định trong tháng `month`, theo thứ tự Danh bạ. */
export function membersInMonth(group: Pick<GroupData, 'players' | 'memberships'>, month: YearMonth): string[] {
  return group.players.map((p) => p.id).filter((id) => isMember(group.memberships, id, month))
}

/**
 * Người tham gia mặc định khi tạo Buổi chơi vào ngày `date`: mọi Thành viên cố định của tháng
 * của ngày đó, có mặt, theo thứ tự Danh bạ.
 */
export function defaultParticipants(group: Pick<GroupData, 'players' | 'memberships'>, date: IsoDate): Participant[] {
  return membersInMonth(group, date.slice(0, 7)).map((playerId) => ({
    playerId,
    status: 'present',
    personalCosts: [],
    paid: false,
  }))
}
