import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { dataLayer } from '../data'
import type { GroupAccount, Invitation } from '../domain'
import { GroupAccessContext, MyInvitationsContext, NO_GROUP_ACCESS, type GroupAccess, type MyInvitationsState } from './invitationsContext'

/** Theo dõi các Lời mời đang chờ gửi tới `email` (email của Tài khoản đang đăng nhập). */
export function MyInvitationsProvider({ email, children }: { email: string | null; children: ReactNode }) {
  const [state, setState] = useState<MyInvitationsState>(email ? { status: 'loading' } : { status: 'ready', invitations: [] })
  useEffect(() => {
    if (!email) return
    return dataLayer.subscribeMyInvitations(
      email,
      (invitations) => setState({ status: 'ready', invitations }),
      (error) => setState({ status: 'error', error }),
    )
  }, [email])
  return <MyInvitationsContext.Provider value={state}>{children}</MyInvitationsContext.Provider>
}

/**
 * Theo dõi Người xem (`accounts`) và Lời mời đang chờ của Nhóm `groupId`. Chỉ bật khi `enabled` (Tài khoản là
 * Thủ quỹ): Người xem không đọc được `accounts` của người khác.
 */
export function GroupAccessProvider({
  groupId,
  uid,
  enabled,
  children,
}: {
  groupId: string
  uid: string
  enabled: boolean
  children: ReactNode
}) {
  const key = `${groupId}\n${uid}`
  const [state, setState] = useState<{ key: string; accounts?: GroupAccount[]; invitations?: Invitation[] }>({ key: '' })
  useEffect(() => {
    if (!enabled) return
    const stops = [
      dataLayer.subscribeGroupAccounts(groupId, (accounts) =>
        setState((current) => (current.key === key ? { ...current, accounts } : { key, accounts })),
      ),
      dataLayer.subscribeGroupInvitations(groupId, uid, (invitations) =>
        setState((current) => (current.key === key ? { ...current, invitations } : { key, invitations })),
      ),
    ]
    return () => stops.forEach((stop) => stop())
  }, [enabled, groupId, uid, key])
  const current = enabled && state.key === key ? state : null
  const value = useMemo<GroupAccess>(
    () =>
      current
        ? { ready: !!current.accounts && !!current.invitations, accounts: current.accounts ?? [], invitations: current.invitations ?? [] }
        : NO_GROUP_ACCESS,
    [current],
  )
  return <GroupAccessContext.Provider value={value}>{children}</GroupAccessContext.Provider>
}
