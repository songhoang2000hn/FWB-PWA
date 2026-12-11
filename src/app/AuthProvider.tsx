import { useEffect, useState, type ReactNode } from 'react'
import { dataLayer } from '../data'
import { AuthContext, type AuthState } from './authContext'

/** Theo dõi người dùng đăng nhập cho toàn app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthState>(undefined)
  useEffect(() => dataLayer.onUserChanged(setUser), [])
  return <AuthContext.Provider value={user}>{children}</AuthContext.Provider>
}
