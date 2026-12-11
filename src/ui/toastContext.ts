import { createContext, useContext } from 'react'

export type ShowToast = (message: string) => void

export const ToastContext = createContext<ShowToast>(() => {})

/** Hàm hiện thông báo ngắn, ví dụ `toast('Đã lưu')`. */
export function useToast(): ShowToast {
  return useContext(ToastContext)
}
