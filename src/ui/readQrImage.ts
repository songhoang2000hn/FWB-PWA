// Đọc mã QR trong một ảnh ngay trên máy (ADR 0009). Thư viện jsQR chỉ được tải khi cần, để không làm
// nặng lần mở app đầu tiên.

/** Cạnh dài nhất của ảnh khi đọc: ảnh chụp màn hình lớn hơn thì thu nhỏ cho nhanh mà vẫn đủ nét. */
const MAX_EDGE = 1000

/** Chuỗi trong mã QR của ảnh; `null` khi không tìm thấy hay không đọc được mã nào (kể cả file không phải ảnh). */
export async function readQrImage(file: Blob): Promise<string | null> {
  const [{ default: jsQR }, bitmap] = await Promise.all([import('jsqr'), createImageBitmap(file).catch(() => null)])
  if (!bitmap) return null
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    context.drawImage(bitmap, 0, 0, width, height)
    const { data } = context.getImageData(0, 0, width, height)
    // Thử cả ảnh đảo màu: một số app vẽ QR sáng trên nền tối.
    return jsQR(data, width, height, { inversionAttempts: 'attemptBoth' })?.data || null
  } finally {
    bitmap.close()
  }
}
