import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

/** Lề trắng quanh mã, tính bằng số ô (chuẩn QR yêu cầu ít nhất 4 ô để quét chắc chắn). */
const QUIET_ZONE = 4

/**
 * Vẽ mã QR từ một chuỗi: đen trên nền trắng, mức sửa lỗi M, không logo (ADR 0009). Chuỗi được mã hoá
 * UTF-8, như các app ngân hàng đọc. SVG co giãn theo chiều rộng của khung chứa.
 */
export function QrCode({ payload, label }: { payload: string; label: string }) {
  const { size, path } = useMemo(() => qrPath(payload), [payload])
  return (
    <svg className="qr-code" viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}

function qrPath(payload: string): { size: number; path: string } {
  const qr = qrcode(0, 'M')
  // Thư viện lấy mỗi ký tự là một byte: đưa vào chuỗi byte UTF-8 để ký tự có dấu không bị hỏng.
  qr.addData(String.fromCharCode(...new TextEncoder().encode(payload)), 'Byte')
  qr.make()
  const count = qr.getModuleCount()
  let path = ''
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) path += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`
    }
  }
  return { size: count + QUIET_ZONE * 2, path }
}
