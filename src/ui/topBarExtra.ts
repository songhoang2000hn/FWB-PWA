import { createContext, useContext, type ReactNode } from 'react'

/**
 * Phần tử thêm vào cuối mọi header (`TopBar`, header riêng của Tổng quan qua `useTopBarExtra`), ví dụ chuông
 * Thông báo. App đặt giá trị cho các vùng màn hình cần có; mặc định không có gì.
 */
export const TopBarExtraContext = createContext<ReactNode>(null)

/** Phần tử thêm vào cuối header của màn hình hiện tại. */
export function useTopBarExtra(): ReactNode {
  return useContext(TopBarExtraContext)
}
