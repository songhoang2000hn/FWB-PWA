import { describe, expect, it } from 'vitest'
import { FUND_QR_MAX_LENGTH, fundQrProblem } from './index'

// Chuỗi giả theo dạng VietQR/EMVCo, không phải tài khoản thật.
const PAYLOAD = '00020101021138570010A000000727012700069704220113000000000000208QRIBFTTA53037045802VN6304ABCD'

describe('chuỗi thanh toán của QR Quỹ', () => {
  it('nhận chuỗi bắt đầu bằng 000201', () => {
    expect(fundQrProblem(PAYLOAD)).toBeNull()
  })

  it('ảnh không có QR đọc được thì báo không đọc được', () => {
    expect(fundQrProblem(null)).toBe('unreadable')
    expect(fundQrProblem('')).toBe('unreadable')
  })

  it('QR không phải mã thanh toán (link, chữ thường) thì không nhận', () => {
    expect(fundQrProblem('https://example.com')).toBe('notPayment')
    expect(fundQrProblem('Xin chào')).toBe('notPayment')
    expect(fundQrProblem('000101')).toBe('notPayment')
    expect(fundQrProblem(' 000201')).toBe('notPayment')
  })

  it('chuỗi quá dài thì không nhận', () => {
    expect(fundQrProblem('000201'.padEnd(FUND_QR_MAX_LENGTH - 1, '0'))).toBeNull()
    expect(fundQrProblem('000201'.padEnd(FUND_QR_MAX_LENGTH, '0'))).toBe('notPayment')
  })
})
