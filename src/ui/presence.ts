import { useEffect, useState } from 'react'

/** Thời gian animation đóng của bottom sheet (khớp với `--motion-sheet-out` trong theme.css). */
export const SHEET_EXIT_MS = 200

/**
 * Giữ một thành phần trong cây thêm `exitMs` sau khi `open` thành `false`, để kịp chạy animation đóng.
 * Dùng cho các sheet chỉ dựng nội dung khi mở (`present ? <Inner open={open} /> : null`): nội dung vẫn
 * được dựng lại từ đầu ở lần mở sau.
 */
export function usePresence(open: boolean, exitMs: number = SHEET_EXIT_MS): boolean {
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)
  useEffect(() => {
    if (open || !present) return
    const timer = setTimeout(() => setPresent(false), reducedMotion() ? 0 : exitMs)
    return () => clearTimeout(timer)
  }, [open, present, exitMs])
  return open || present
}

function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
}
