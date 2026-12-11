// Ảnh cho E2E của QR Quỹ, tạo ngay lúc chạy test (không lưu ảnh QR thật nào trong repo).
import { readFileSync } from 'node:fs'
import qrcode from 'qrcode-generator'

/** Chuỗi thanh toán giả theo dạng VietQR/EMVCo (bắt đầu bằng `000201`), không phải tài khoản thật. */
export const FAKE_PAYMENT_PAYLOAD =
  '00020101021238570010A00000072701270006970436011300000000000000208QRIBFTTA53037045802VN62150811Quy nhom FWB6304ABCD'

/** File ảnh để đưa vào ô chọn file (`setInputFiles`). */
export interface ImageFile {
  name: string
  mimeType: string
  buffer: Buffer
}

/** Ảnh QR (GIF đen trắng) của một chuỗi bất kỳ, có lề trắng như ảnh chụp màn hình. */
export function qrImage(payload: string, name = 'qr.gif'): ImageFile {
  const qr = qrcode(0, 'M')
  qr.addData(payload)
  qr.make()
  const dataUrl = qr.createDataURL(8, 48)
  return { name, mimeType: 'image/gif', buffer: Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64') }
}

/** Ảnh không có mã QR nào (biểu tượng của app). */
export function imageWithoutQr(): ImageFile {
  return { name: 'logo.png', mimeType: 'image/png', buffer: readFileSync(new URL('../../public/pwa-192x192.png', import.meta.url)) }
}
