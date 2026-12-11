// Chữ hiển thị dùng chung cho Danh bạ, chi tiết Người chơi và Kỳ thành viên (theo GLOSSARY).
import type {
  DebtItem,
  Membership,
  MembershipProblem,
  MembershipStatus,
  ParticipantStatus,
  SessionResult,
  YearMonth,
} from '../../domain'
import { formatDayMonth, formatMonth } from '../../ui'
// Đi thẳng vào sessionText (không qua index) để Danh bạ và Buổi chơi không import vòng nhau.
import { playTimeText } from '../sessions/sessionText'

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

/**
 * Trạng thái của Người tham gia (theo GLOSSARY): Có mặt, Vắng, tính (vẫn trong Mẫu số chia), Vắng, miễn
 * (không trong Mẫu số chia). Cùng một tên cho Thành viên cố định và Khách.
 */
export function participantStatusText(status: ParticipantStatus): string {
  if (status === 'present') return 'Có mặt'
  if (status === 'absentCounted') return 'Vắng, tính'
  return 'Vắng, miễn'
}

/**
 * Tên một khoản Công nợ. Khoản của Buổi chơi ghi ngày kèm Giờ chơi (`Phần chia Buổi chơi 10/12 · 18:30–20:30`),
 * lấy Giờ chơi từ `sessions` (`ledger.sessions`); không tìm thấy Buổi chơi thì chỉ ghi ngày.
 */
export function debtItemText(item: DebtItem, sessions: Readonly<Record<string, SessionResult>>): string {
  if (item.kind === 'monthlyFee') return `Phí tháng ${formatMonth(item.month).replace('Tháng ', '')}`
  const playTime = sessions[item.sessionId]?.playTime
  const when = playTime ? `${formatDayMonth(item.date)} · ${playTimeText(playTime)}` : formatDayMonth(item.date)
  return item.kind === 'guestShare' ? `Phần chia Buổi chơi ${when}` : `Chi phí riêng Buổi chơi ${when}`
}
