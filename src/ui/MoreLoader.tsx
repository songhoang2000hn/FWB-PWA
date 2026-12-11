import { useEffect, useRef } from 'react'
import type { MoreLoaderProps } from './incrementalList'

/** Khoảng cách (px) trước khi phần tử canh lộ ra thì đã hiện thêm, để cuộn không bị khựng. */
const LOOK_AHEAD = '200px'

/**
 * Phần tử canh ở cuối một danh sách hiện dần (`useIncrementalList`): cuộn gần tới thì hiện thêm một lượt.
 * Sau mỗi lượt canh lại, để danh sách ngắn hơn màn hình vẫn hiện tiếp cho đến hết. Nằm trong bottom sheet
 * thì canh theo vùng cuộn của sheet (`.sheet-body`), để khoảng hiện trước `LOOK_AHEAD` tính theo sheet.
 */
export function MoreLoader({ shown, onMore }: MoreLoaderProps) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const sentinel = ref.current
    if (!sentinel || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onMore()
      },
      { root: sentinel.closest('.sheet-body'), rootMargin: LOOK_AHEAD },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [shown, onMore])
  return (
    <div ref={ref} className="more-loader" data-testid="more-loader">
      <span className="spinner" aria-hidden="true" />
      Đang hiện thêm…
    </div>
  )
}
