import { useEffect, useState, type ReactNode } from 'react'
import { dataLayer } from '../data'
import { accountGroups } from '../domain'
import { GroupsContext, type GroupsState } from './groupsContext'

/**
 * Theo dõi các Nhóm Tài khoản `uid` vào được: Nhóm của mình và Nhóm mình là Người xem (Nhóm bị Thủ quỹ xoá thì
 * ẩn với Người xem, `accountGroups`). Đổi tài khoản thì gắn `key` mới để bắt đầu lại từ đầu.
 */
export function GroupsProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [state, setState] = useState<GroupsState>({ status: 'loading' })
  useEffect(
    () =>
      dataLayer.subscribeGroups(
        uid,
        (groups, fromCache) => setState({ status: 'ready', groups: accountGroups(groups, uid), fromCache }),
        (error) => setState({ status: 'error', error }),
      ),
    [uid],
  )
  return <GroupsContext.Provider value={state}>{children}</GroupsContext.Provider>
}
