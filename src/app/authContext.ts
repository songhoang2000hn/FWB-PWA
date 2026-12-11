import { createContext, useContext } from 'react'
import type { CurrentUser } from '../data'

/** `undefined`: chưa biết (đang đọc phiên đã lưu); `null`: chưa đăng nhập. */
export type AuthState = CurrentUser | null | undefined

export const AuthContext = createContext<AuthState>(undefined)

/** Người dùng hiện tại (xem `AuthState`). */
export function useAuthState(): AuthState {
  return useContext(AuthContext)
}

/** Thủ quỹ đang đăng nhập. Chỉ dùng bên trong phần app đã đăng nhập. */
export function useCurrentUser(): CurrentUser {
  const user = useContext(AuthContext)
  if (!user) throw new Error('useCurrentUser chỉ dùng được sau khi đã đăng nhập.')
  return user
}
