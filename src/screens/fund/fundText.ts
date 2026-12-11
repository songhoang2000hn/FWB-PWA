// Chữ hiển thị và đường dẫn dùng chung cho Sổ, Giao dịch khác, Kiểm quỹ và Tổng quan (theo GLOSSARY).
import { paths } from '../../app/routes'
import type { FundWarning, GroupData, LedgerEntry, PlayTime, Vnd, YearMonth } from '../../domain'
import { formatMonth, formatVnd } from '../../ui'
import { sessionTitle } from '../sessions'
import { purchaseQuantityText } from '../shuttleStock'

/** `2026-12` → `Phí tháng 12/2026`. */
export function monthlyFeeName(month: YearMonth): string {
  return `Phí tháng ${formatMonth(month).replace('Tháng ', '')}`
}

/** Tên Người chơi theo id; người đã bị xoá khỏi Danh bạ vẫn có tên đọc được. */
export function playerName(data: GroupData, playerId: string): string {
  return data.players.find((p) => p.id === playerId)?.name ?? 'Người chơi đã xoá'
}

/** Giờ chơi của Buổi chơi sinh ra dòng sổ (`undefined` nếu Buổi chơi không còn). */
function playTimeOf(data: GroupData, sessionId: string): PlayTime | undefined {
  return data.sessions.find((s) => s.id === sessionId)?.playTime
}

/** Tên một dòng sổ (loại và mô tả). */
export function ledgerEntryTitle(entry: LedgerEntry, data: GroupData): string {
  switch (entry.kind) {
    case 'monthlyFee':
      return `${monthlyFeeName(entry.month)} · ${playerName(data, entry.playerId)}`
    case 'guestShare':
      return `Phần chia · ${playerName(data, entry.playerId)}`
    case 'personalCostReimbursement':
      return `Hoàn lại Chi phí riêng · ${playerName(data, entry.playerId)}`
    case 'sessionExpense':
      return `Buổi chơi ${sessionTitle(entry.date, playTimeOf(data, entry.sourceId))}`
    case 'shuttlePurchase': {
      const purchase = data.shuttlePurchases.find((p) => p.id === entry.sourceId)
      return purchase ? `Nhập cầu · ${purchaseQuantityText(purchase)}` : 'Nhập cầu'
    }
    case 'otherTransaction':
      return entry.description || 'Giao dịch khác'
    case 'adjustment':
      return 'Điều chỉnh (Kiểm quỹ)'
  }
}

/** Chi tiết thêm của một dòng sổ (phần nhỏ dưới tên); rỗng khi không có gì thêm. */
export function ledgerEntryDetail(entry: LedgerEntry, data: GroupData): string {
  switch (entry.kind) {
    case 'guestShare':
    case 'personalCostReimbursement':
      return `Buổi chơi ${sessionTitle(entry.date, playTimeOf(data, entry.sourceId))}`
    case 'sessionExpense': {
      const parts = [`Tiền sân ${formatVnd(entry.courtFee)}`]
      if (entry.sharedCost > 0) parts.push(`Chi phí chung ${formatVnd(entry.sharedCost)}`)
      if (entry.personalCost > 0) parts.push(`Chi phí riêng ${formatVnd(entry.personalCost)}`)
      return parts.join(' · ')
    }
    case 'otherTransaction':
      return 'Giao dịch khác'
    case 'adjustment':
      return data.adjustments.find((a) => a.id === entry.sourceId)?.note ?? ''
    default:
      return ''
  }
}

/** Bản ghi gốc của một dòng sổ, để bấm vào là đến đúng chỗ sửa. */
export function ledgerEntryPath(groupId: string, entry: LedgerEntry): string {
  switch (entry.kind) {
    case 'monthlyFee':
      return paths.monthlyFees(groupId, entry.month)
    case 'guestShare':
    case 'personalCostReimbursement':
    case 'sessionExpense':
      return paths.session(groupId, entry.sourceId)
    case 'shuttlePurchase':
      return paths.shuttlePurchase(groupId, entry.sourceId)
    case 'otherTransaction':
      return paths.otherTransaction(groupId, entry.sourceId)
    case 'adjustment':
      return paths.adjustment(groupId, entry.sourceId)
  }
}

/** Khoá React ổn định cho một dòng sổ (một Buổi chơi có nhiều dòng, một Phí tháng có nhiều người). */
export function ledgerEntryKey(entry: LedgerEntry): string {
  switch (entry.kind) {
    case 'monthlyFee':
      return `monthlyFee/${entry.sourceId}/${entry.playerId}`
    case 'guestShare':
    case 'personalCostReimbursement':
      return `${entry.kind}/${entry.sourceId}/${entry.playerId}`
    default:
      return `${entry.kind}/${entry.sourceId}`
  }
}

/** Cảnh báo của Quỹ (ADR 0007). */
export function fundWarningText(warning: FundWarning, data: GroupData): string {
  const who = playerName(data, warning.playerId)
  const fee = monthlyFeeName(warning.month)
  switch (warning.kind) {
    case 'monthlyFeePaidByNonMember':
      return `${who} được đánh dấu đã đóng ${fee} nhưng không phải Thành viên cố định tháng đó. Khoản này vẫn tính vào Quỹ.`
    case 'monthlyFeePaidWithoutFee':
      return `${who} được đánh dấu đã đóng ${fee} nhưng tháng đó chưa có mức Phí tháng, nên chưa tính vào Quỹ.`
  }
}

/** Chênh lệch Kiểm quỹ: `Thừa 20.000đ so với sổ`, `Thiếu 5.000đ so với sổ`, `Khớp sổ`. */
export function cashDifferenceText(difference: Vnd): string {
  if (difference === 0) return 'Khớp sổ'
  return difference > 0 ? `Thừa ${formatVnd(difference)} so với sổ` : `Thiếu ${formatVnd(-difference)} so với sổ`
}

