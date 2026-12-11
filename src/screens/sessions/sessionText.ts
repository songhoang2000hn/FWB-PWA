// Chữ hiển thị dùng chung cho các màn hình Buổi chơi (theo GLOSSARY).
import type { IsoDate, PlayTime, SessionResult, SessionWarning, ShareLine } from '../../domain'
import { formatDayMonth, formatNumber, formatWeekday } from '../../ui'

/** Tên ngắn của Buổi chơi: `T7 13/12 · 18:30–20:30`; không có Giờ chơi thì chỉ có ngày (`T7 13/12`). */
export function sessionTitle(date: IsoDate, playTime?: PlayTime): string {
  const day = `${formatWeekday(date)} ${formatDayMonth(date)}`
  return playTime ? `${day} · ${playTimeText(playTime)}` : day
}

/** Giờ chơi: `18:30–20:30`. */
export function playTimeText(playTime: PlayTime): string {
  return `${playTime.start}–${playTime.end}`
}

/** Cảnh báo của một Buổi chơi (user stories 55, 56). */
export function sessionWarningText(warning: SessionWarning): string {
  switch (warning.kind) {
    case 'zeroSplitCount':
      return 'Mẫu số chia bằng 0: không ai được tính phần nên chưa chia được chi phí. Thêm Người tham gia hoặc đổi trạng thái.'
    case 'shuttlesExceedStock':
      return `Số quả dùng vượt Kho cầu ${formatNumber(warning.shortage)} quả. Có thể còn thiếu một Lần nhập cầu.`
    case 'noAverageCost':
      return 'Kho cầu chưa có Giá bình quân nên tiền cầu đang tính là 0đ. Ghi Lần nhập cầu để có giá.'
  }
}

/** Người trong Buổi chơi còn phải trả Quỹ mà chưa trả (Khách chưa trả, Chi phí riêng chưa hoàn lại). */
export function unpaidLines(result: SessionResult): ShareLine[] {
  return result.shares.filter((line) => line.amountDue > 0 && !line.paid)
}

/** Nhãn công tắc đã trả của một dòng: Khách trả Phần chia, còn lại là hoàn lại Chi phí riêng. */
export function paidLabel(line: ShareLine): string {
  return line.role === 'guest' && line.inSplitCount ? 'Đã trả' : 'Đã hoàn lại Chi phí riêng'
}
