import { useCallback, useState } from 'react'
import { useLocation } from 'wouter'

/** Số dòng hiện thêm mỗi lần của danh sách dài (`useIncrementalList`). */
export const LIST_BATCH = 20

/** Số dòng hiện sau khi hiện thêm một lần: thêm một lượt, không quá tổng số dòng. */
export function nextShown(shown: number, total: number, batch = LIST_BATCH): number {
  return Math.min(total, shown + batch)
}

/** Số dòng hiện lúc đầu (hoặc khi bắt đầu lại): một lượt, hoặc tất cả nếu danh sách ngắn hơn. */
export function initialShown(total: number, batch = LIST_BATCH): number {
  return Math.min(total, batch)
}

/** Có `IntersectionObserver` không (trình duyệt cũ, môi trường test không có thì hiện hết một lần). */
function canObserve(): boolean {
  return typeof IntersectionObserver !== 'undefined'
}

/** Thuộc tính truyền cho `MoreLoader` (phần tử canh cuối danh sách). */
export interface MoreLoaderProps {
  /** Số dòng đang hiện; đổi thì `MoreLoader` canh lại, để hiện tiếp nếu phần tử canh vẫn trong màn hình. */
  shown: number
  onMore: () => void
}

/**
 * Hiện dần một danh sách dài: 20 dòng đầu, cuộn gần cuối thì hiện thêm 20 dòng (`MoreLoader` đặt ngay sau
 * danh sách). Dữ liệu đã có sẵn trong bộ nhớ (ADR 0001), nên chỉ là hiện dần, không đọc thêm Firestore.
 * Đổi đường dẫn, hoặc đổi `resetKey` (tháng đang chọn, ô tìm…), thì bắt đầu lại từ 20 dòng đầu.
 * Không có `IntersectionObserver` thì hiện hết.
 */
export function useIncrementalList<T>(
  items: readonly T[],
  resetKey = '',
): { shown: T[]; total: number; loader: MoreLoaderProps | null } {
  const [path] = useLocation()
  const key = `${path}\n${resetKey}`
  const [state, setState] = useState({ key, count: LIST_BATCH })
  // Bắt đầu lại ngay trong lần render này khi đổi đường dẫn hoặc bộ lọc, không đợi effect.
  let count = state.count
  if (state.key !== key) {
    count = LIST_BATCH
    setState({ key, count })
  }
  const total = items.length
  const limit = canObserve() ? initialShown(total, count) : total
  const onMore = useCallback(
    () => setState((s) => (s.key === key ? { key, count: nextShown(s.count, total) } : s)),
    [key, total],
  )
  return {
    shown: items.slice(0, limit),
    total,
    loader: limit < total ? { shown: limit, onMore } : null,
  }
}
