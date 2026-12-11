import { useCallback } from 'react'
import { useLocation } from 'wouter'

/** Khoá trong `history.state` giữ độ sâu của mục lịch sử: trang mở đầu tiên của app là 0. */
const DEPTH_KEY = '__fwbDepth'

function depthOf(state: unknown): number {
  if (state && typeof state === 'object' && DEPTH_KEY in state) {
    const depth = (state as Record<string, unknown>)[DEPTH_KEY]
    if (typeof depth === 'number') return depth
  }
  return 0
}

function withDepth(state: unknown, depth: number): unknown {
  if (state === null || state === undefined) return { [DEPTH_KEY]: depth }
  if (typeof state === 'object' && !Array.isArray(state)) return { ...state, [DEPTH_KEY]: depth }
  return state
}

/**
 * Ghi độ sâu vào từng mục lịch sử (bọc `pushState`/`replaceState`), để nút quay lại biết trang trước có
 * thuộc app không. Gọi một lần trước khi dựng app.
 */
export function installHistoryDepth(): void {
  const { history } = window
  const push = history.pushState.bind(history)
  const replace = history.replaceState.bind(history)
  history.pushState = (state, unused, url) => push(withDepth(state, depthOf(history.state) + 1), unused, url)
  history.replaceState = (state, unused, url) => replace(withDepth(state, depthOf(history.state)), unused, url)
}

/** Có trang trước trong app để quay lại không (không phải trang đầu tiên mở app). */
export function canGoBack(): boolean {
  return depthOf(window.history.state) > 0
}

/**
 * Quay lại trang trước. Mở thẳng trang này (link, tải lại ở trang đầu) thì không có trang trước trong app:
 * sang `fallback` (thay mục lịch sử hiện tại).
 */
export function useGoBack(): (fallback: string) => void {
  const [, navigate] = useLocation()
  return useCallback(
    (fallback: string) => {
      if (canGoBack()) window.history.back()
      else navigate(fallback, { replace: true })
    },
    [navigate],
  )
}
