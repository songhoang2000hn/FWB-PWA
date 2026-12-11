// QR Quỹ (GLOSSARY mục QR Quỹ, ADR 0009): chỉ lưu chuỗi thanh toán đọc được từ ảnh QR, không lưu ảnh.

/** Chuỗi thanh toán dài hơn mức này thì không nhận (Security Rules cũng chặn). Mã thật khoảng 200 ký tự. */
export const FUND_QR_MAX_LENGTH = 1000

/**
 * Mã thanh toán theo chuẩn EMVCo (VietQR, MoMo…) luôn mở đầu bằng trường 00 "Payload Format Indicator"
 * có giá trị 01, tức chuỗi `000201`.
 */
const PAYMENT_PREFIX = '000201'

/** Lý do không nhận một ảnh QR: không đọc được mã, hoặc đọc được nhưng không phải mã thanh toán. */
export type FundQrProblem = 'unreadable' | 'notPayment'

/**
 * Kiểm tra chuỗi đọc được từ ảnh (`null` là ảnh không có QR đọc được). Trả về `null` khi đây là chuỗi
 * thanh toán dùng được làm QR Quỹ.
 */
export function fundQrProblem(decoded: string | null): FundQrProblem | null {
  if (decoded === null || decoded === '') return 'unreadable'
  if (!decoded.startsWith(PAYMENT_PREFIX) || decoded.length >= FUND_QR_MAX_LENGTH) return 'notPayment'
  return null
}
