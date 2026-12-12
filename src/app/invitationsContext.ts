// Lời mời và Người xem (issue #64): dữ liệu theo dõi ngoài sổ của Nhóm.
// - Lời mời đang chờ gửi tới Tài khoản đang đăng nhập (màn bắt đầu, trang Đồng ý Lời mời).
// - Người xem và Lời mời đang chờ của Nhóm đang mở; chỉ Thủ quỹ đọc được (email chỉ Thủ quỹ thấy, ADR 0010).
// Provider nằm ở `InvitationsProvider.tsx`.
import { createContext, useContext } from 'react'
import type { GroupAccount, Invitation } from '../domain'

/** Lời mời đang chờ gửi tới mình. */
export type MyInvitationsState = { status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; invitations: Invitation[] }

export const MyInvitationsContext = createContext<MyInvitationsState>({ status: 'loading' })

/** Các Lời mời đang chờ mình trả lời, mới nhất trước. */
export function useMyInvitations(): MyInvitationsState {
  return useContext(MyInvitationsContext)
}

/** Người xem đang vào Nhóm và Lời mời đang chờ của Nhóm đang mở (chỉ Thủ quỹ có). */
export interface GroupAccess {
  /** Đã có kết quả từ cả hai truy vấn. */
  ready: boolean
  accounts: GroupAccount[]
  /** Lời mời đang chờ (`pending`), mới nhất trước. */
  invitations: Invitation[]
}

export const NO_GROUP_ACCESS: GroupAccess = { ready: false, accounts: [], invitations: [] }

export const GroupAccessContext = createContext<GroupAccess>(NO_GROUP_ACCESS)

/** Người xem và Lời mời đang chờ của Nhóm đang mở; Người xem luôn nhận danh sách rỗng. */
export function useGroupAccess(): GroupAccess {
  return useContext(GroupAccessContext)
}
