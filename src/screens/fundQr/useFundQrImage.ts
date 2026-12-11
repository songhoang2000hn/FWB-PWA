import { useState } from 'react'
import { fundQrProblem } from '../../domain'
import { readQrImage } from '../../ui'
import { fundQrProblemText } from './fundQrText'

/**
 * Đọc ảnh QR Thủ quỹ vừa chọn ngay trên máy (ADR 0009). Là mã thanh toán thì gọi `onPayload` với chuỗi
 * đọc được; không thì giữ lời báo lỗi trong `error` và không gọi gì (không lưu gì).
 */
export function useFundQrImage(onPayload: (payload: string) => void) {
  const [reading, setReading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function read(file: File) {
    setReading(true)
    setError(null)
    const payload = await readQrImage(file).catch(() => null)
    setReading(false)
    const problem = fundQrProblem(payload)
    if (problem || !payload) {
      setError(fundQrProblemText(problem ?? 'unreadable'))
      return
    }
    onPayload(payload)
  }

  return { read, reading, error, clearError: () => setError(null) }
}
