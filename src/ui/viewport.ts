/** Ngưỡng cuộn (px) để coi là đã cuộn khỏi đầu trang. */
const SCROLLED_AFTER = 4

/**
 * Ghi `data-scrolled` lên `<html>` khi trang đã cuộn khỏi đầu, để header dính (`.topbar`) đổ bóng tách
 * khỏi nội dung bên dưới.
 */
export function installScrollShadow(): void {
  const root = document.documentElement
  const update = () => {
    if (window.scrollY > SCROLLED_AFTER) root.dataset.scrolled = ''
    else delete root.dataset.scrolled
  }
  update()
  window.addEventListener('scroll', update, { passive: true })
}

/**
 * Chặn phóng to trên PWA. iOS bỏ qua `user-scalable=no` trong thẻ viewport, nên chặn thêm cử chỉ chụm
 * ngón (`gesturestart`, chỉ có trên Safari) và chạm hai lần (CSS `touch-action: manipulation`).
 */
export function preventZoom(): void {
  const block = (event: Event) => event.preventDefault()
  document.addEventListener('gesturestart', block)
  document.addEventListener('gesturechange', block)
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) event.preventDefault()
    },
    { passive: false },
  )
}
