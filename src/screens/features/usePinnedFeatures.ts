import { useCallback, useState } from 'react'
import { readLocal, useToast, writeLocal } from '../../ui'
import { MAX_PINNED, parsePinned, togglePinned } from './featureList'

/** Lựa chọn lưu trên máy, dùng chung cho mọi Nhóm. */
const KEY = 'fwb.pinnedFeatures'

/** Các mục đang ghim lên Tổng quan và hàm ghim/bỏ ghim (đủ 4 mục thì báo toast, không ghim thêm). */
export function usePinnedFeatures(): [string[], (id: string) => void] {
  const [pinned, setPinned] = useState(() => parsePinned(readLocal(KEY)))
  const toast = useToast()
  const toggle = useCallback(
    (id: string) => {
      const next = togglePinned(pinned, id)
      if (next.full) {
        toast(`Tối đa ${MAX_PINNED} lối tắt. Bỏ ghim một mục trước.`)
        return
      }
      writeLocal(KEY, JSON.stringify(next.pinned))
      setPinned(next.pinned)
    },
    [pinned, toast],
  )
  return [pinned, toggle]
}
