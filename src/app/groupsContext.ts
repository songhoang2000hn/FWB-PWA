import { createContext, useContext } from 'react'
import type { Group } from '../data'

/** Danh sách Nhóm của Thủ quỹ. */
export type GroupsState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | { status: 'ready'; groups: Group[] }

export const GroupsContext = createContext<GroupsState>({ status: 'loading' })

/** Các Nhóm của Thủ quỹ, sắp theo thời điểm tạo. */
export function useGroups(): GroupsState {
  return useContext(GroupsContext)
}
