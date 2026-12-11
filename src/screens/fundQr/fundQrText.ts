import type { FundQrProblem } from '../../domain'

/** Chú thích dưới QR Quỹ (thẻ QR, QR toàn màn hình). */
export const FUND_QR_CAPTION = 'Quét để chuyển tiền vào Quỹ'

/** Lời báo khi ảnh QR không dùng được làm QR Quỹ. */
export function fundQrProblemText(problem: FundQrProblem): string {
  return problem === 'unreadable'
    ? 'Không đọc được QR thanh toán, thử ảnh rõ hơn.'
    : 'Ảnh có QR nhưng không phải QR thanh toán. Chọn ảnh QR chuyển khoản.'
}
