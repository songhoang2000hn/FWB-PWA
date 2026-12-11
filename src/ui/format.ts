// Định dạng hiển thị kiểu Việt Nam: tiền `120.000đ`, ngày `11/12/2026`, tháng `Tháng 12/2026`.
// Chỉ đổi cách hiển thị, không tính toán số liệu (mọi con số đến từ module domain).
import { splitIntoTubes, type IsoDate, type Vnd, type YearMonth } from '../domain'

/** Dấu trừ hiển thị (U+2212), dễ đọc hơn gạch nối. */
const MINUS = '−'

/** Số nguyên có dấu chấm phân cách hàng nghìn: `1234567` → `1.234.567`, `-5000` → `−5.000`. */
export function formatNumber(value: number): string {
  const rounded = Math.round(value)
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return rounded < 0 ? MINUS + digits : digits
}

/** Số tiền: `120000` → `120.000đ`, `-833` → `−833đ`. */
export function formatVnd(amount: Vnd): string {
  return `${formatNumber(amount)}đ`
}

/** Số tiền luôn có dấu, cho dòng thu/chi: `+120.000đ`, `−50.000đ`, `0đ`. */
export function formatSignedVnd(amount: Vnd): string {
  if (Math.round(amount) === 0) return '0đ'
  return amount > 0 ? `+${formatVnd(amount)}` : formatVnd(amount)
}

/**
 * Số quả trong Kho cầu quy ra Ống cầu + quả lẻ: `30` → `2 ống + 6 quả`, `24` → `2 ống`, `5` → `5 quả`.
 * Kho cầu âm thì hiện số quả còn thiếu: `-14` → `thiếu 14 quả`.
 */
export function formatTubes(count: number): string {
  if (count < 0) return `thiếu ${formatNumber(-count)} quả`
  const { tubes, looseShuttles } = splitIntoTubes(count)
  if (tubes === 0) return `${formatNumber(looseShuttles)} quả`
  if (looseShuttles === 0) return `${formatNumber(tubes)} ống`
  return `${formatNumber(tubes)} ống + ${formatNumber(looseShuttles)} quả`
}

/** Ngày đầy đủ: `2026-12-11` → `11/12/2026`. */
export function formatDate(date: IsoDate): string {
  const [year, month, day] = date.split('-')
  return `${day}/${month}/${year}`
}

/** Ngày ngắn trong năm: `2026-12-11` → `11/12`. */
export function formatDayMonth(date: IsoDate): string {
  const [, month, day] = date.split('-')
  return `${day}/${month}`
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const

/** Thứ trong tuần viết tắt: `2026-12-11` → `T6`, Chủ nhật → `CN`. */
export function formatWeekday(date: IsoDate): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]!
}

/** Tháng: `2026-12` → `Tháng 12/2026`. */
export function formatMonth(month: YearMonth): string {
  const [year, m] = month.split('-')
  return `Tháng ${Number(m)}/${year}`
}

/** Số tiền tối đa nhập được (12 chữ số). */
const MAX_MONEY_DIGITS = 12

/**
 * Đọc chữ Thủ quỹ gõ vào ô nhập tiền. Bỏ mọi ký tự không phải chữ số (dấu chấm, `đ`, khoảng trắng),
 * và mỗi chữ `k` nhân thêm 1.000 (gõ nhanh nghìn đồng: `120k` → `120000`). Rỗng → `null`.
 */
export function parseMoneyInput(text: string): Vnd | null {
  const digits = text.replace(/\D/g, '')
  if (!digits) return null
  const thousands = (text.match(/k/gi) ?? []).length
  const value = digits.replace(/^0+(?=\d)/, '') + '000'.repeat(thousands)
  return Number(value.slice(0, MAX_MONEY_DIGITS))
}

/** Gõ nhanh nghìn đồng: thêm `000` vào cuối số đang có (`120` → `120000`); giữ nguyên nếu đã quá dài. */
export function appendThousand(value: Vnd | null): Vnd | null {
  if (!value) return value
  const next = value * 1000
  return String(next).length > MAX_MONEY_DIGITS ? value : next
}
