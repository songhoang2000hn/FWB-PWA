import { createContext, useContext } from 'react'
import type { Group } from '../data'

/** Danh sách Nhóm của Tài khoản: Nhóm của mình và Nhóm mình là Người xem. */
export type GroupsState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  /** `fromCache`: danh sách mới đọc từ bộ nhớ đệm, có thể còn thiếu Nhóm cho tới khi server trả lời. */
  | { status: 'ready'; groups: Group[]; fromCache: boolean }

export const GroupsContext = createContext<GroupsState>({ status: 'loading' })

/**
 * Các Nhóm của Tài khoản: Nhóm của mình (gồm cả Nhóm đã xoá, tách bằng `splitGroups`) và Nhóm mình là Người xem
 * (chỉ Nhóm chưa bị xoá), sắp theo thời điểm tạo.
 */
export function useGroups(): GroupsState {
  return useContext(GroupsContext)
}
