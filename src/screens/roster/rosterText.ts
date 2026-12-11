// Chữ hiển thị dùng chung cho Danh bạ, chi tiết Người chơi và Kỳ thành viên (theo GLOSSARY).
import type { DebtItem, Membership, MembershipProblem, MembershipStatus, ParticipantStatus, YearMonth } from '../../domain'
import { formatDayMonth, formatMonth } from '../../ui'

/** `2026-03` → `tháng 3/2026`, dùng giữa câu. */
export function monthInSentence(month: YearMonth): string {
  return formatMonth(month).toLowerCase()
}

/** Khoảng tháng của một Kỳ thành viên: `Từ tháng 3/2026 đến hết tháng 5/2026`. */
export function membershipRange(membership: Pick<Membership, 'startMonth' | 'endMonth'>): string {
  const from = `Từ ${monthInSentence(membership.startMonth)}`
  return membership.endMonth === null ? from : `${from} đến hết ${monthInSentence(membership.endMonth)}`
}

/** Một dòng mô tả tư cách hiện tại của Người chơi trong Danh bạ. */
export function membershipStatusText(status: MembershipStatus): string {
  switch (status.kind) {
    case 'member':
      return status.membership.endMonth === null
        ? membershipRange(status.membership)
        : `${membershipRange(status.membership)}, sau đó Rời nhóm`
    case 'upcoming':
      return `Là Thành viên cố định từ ${monthInSentence(status.membership.startMonth)}`
    case 'left':
      return `Đã Rời nhóm sau ${monthInSentence(status.membership.endMonth!)}`
    case 'guest':
      return 'Chơi theo buổi'
  }
}

/** Lý do không lưu được Kỳ thành viên. */
export function membershipProblemText(problem: MembershipProblem): string {
  if (problem.kind === 'endBeforeStart') return 'Tháng cuối cùng phải từ tháng bắt đầu trở đi.'
  const ranges = problem.memberships.map((m) => membershipRange(m).toLowerCase()).join('; ')
  return `Chồng lên Kỳ thành viên khác của người này (${ranges}).`
}

/** Trạng thái của Người tham gia, theo tư cách ở Buổi chơi đó. */
export function participantStatusText(status: ParticipantStatus, role: 'member' | 'guest'): string {
  if (status === 'present') return 'Có mặt'
  if (status === 'absentCounted') return role === 'member' ? 'Vắng, vẫn tính phần' : 'Vắng, vẫn trả'
  return role === 'member' ? 'Vắng, không tính' : 'Vắng, không trả'
}

/**
 * Tên rút gọn của trạng thái, cho nút chọn trạng thái (đủ ngắn để 3 nút nằm trên một dòng). Tên đầy
 * đủ (`participantStatusText`) vẫn là nhãn cho trình đọc màn hình.
 */
export function participantStatusShortText(status: ParticipantStatus): string {
  if (status === 'present') return 'Có mặt'
  if (status === 'absentCounted') return 'Vắng, tính'
  return 'Vắng, miễn'
}

/** Tên một khoản Công nợ. */
export function debtItemText(item: DebtItem): string {
  switch (item.kind) {
    case 'monthlyFee':
      return `Phí tháng ${formatMonth(item.month).replace('Tháng ', '')}`
    case 'guestShare':
      return `Phần chia Buổi chơi ${formatDayMonth(item.date)}`
    case 'personalCost':
      return `Chi phí riêng Buổi chơi ${formatDayMonth(item.date)}`
  }
}
