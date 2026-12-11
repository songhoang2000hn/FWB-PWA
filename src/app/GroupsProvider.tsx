import { useEffect, useState, type ReactNode } from 'react'
import { dataLayer } from '../data'
import { GroupsContext, type GroupsState } from './groupsContext'

/** Theo dõi các Nhóm mà `ownerId` là chủ. Đổi tài khoản thì gắn `key` mới để bắt đầu lại từ đầu. */
export function GroupsProvider({ ownerId, children }: { ownerId: string; children: ReactNode }) {
  const [state, setState] = useState<GroupsState>({ status: 'loading' })
  useEffect(
    () =>
      dataLayer.subscribeGroups(
        ownerId,
        (groups, fromCache) => setState({ status: 'ready', groups, fromCache }),
        (error) => setState({ status: 'error', error }),
      ),
    [ownerId],
  )
  return <GroupsContext.Provider value={state}>{children}</GroupsContext.Provider>
}
