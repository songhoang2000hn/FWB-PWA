// Đường dẫn của app. Nhóm đang chọn nằm trong URL (`/groups/:groupId/...`) để mở lại đúng chỗ.
// Màn hình tạo link bằng các hàm ở đây, không tự ghép chuỗi.

/** Các tab ở thanh dưới, theo thứ tự hiển thị. `''` là Tổng quan (trang gốc của Nhóm). */
export const GROUP_TABS = [
  { segment: '', label: 'Tổng quan', icon: 'overview' },
  { segment: 'sessions', label: 'Buổi chơi', icon: 'sessions' },
  { segment: 'monthly-fees', label: 'Phí tháng', icon: 'monthlyFees' },
  { segment: 'shuttle-stock', label: 'Kho cầu', icon: 'shuttleStock' },
  { segment: 'more', label: 'Thêm', icon: 'more' },
] as const

export type GroupTabSegment = (typeof GROUP_TABS)[number]['segment']

export const paths = {
  home: '/',
  newGroup: '/groups/new',
  /** Trang Thông báo (ngoài mọi Nhóm: Thông báo gom từ mọi Nhóm). */
  notifications: '/notifications',
  /** Trang Đồng ý Lời mời (ngoài mọi Nhóm: người được mời chưa vào Nhóm). */
  invitation(invitationId: string): string {
    return `/invitations/${encodeURIComponent(invitationId)}`
  },
  /** Trang trong một Nhóm: `group(id)` là Tổng quan, `group(id, 'sessions')` là tab Buổi chơi... */
  group(groupId: string, ...segments: string[]): string {
    return ['/groups', encodeURIComponent(groupId), ...segments.filter(Boolean)].join('/')
  },
  /** Trang Tính năng của Nhóm: mọi màn ngoài các tab, ghim lối tắt lên Tổng quan. */
  features(groupId: string): string {
    return paths.group(groupId, 'features')
  },
  /** Màn Các Nhóm (mở từ tab Thêm): tìm, chuyển Nhóm, tạo Nhóm mới. Nằm trong Nhóm đang xem để biết Nhóm nào đang xem. */
  groups(groupId: string): string {
    return paths.group(groupId, 'groups')
  },
  /** Sửa Nhóm (tên) và Mở sổ. */
  groupSettings(groupId: string): string {
    return paths.group(groupId, 'settings')
  },
  /** Tài khoản liên kết (chỉ Thủ quỹ): ai đang vào Nhóm, Lời mời đang chờ, mời vào Nhóm. */
  accounts(groupId: string): string {
    return paths.group(groupId, 'accounts')
  },
  /** QR Quỹ của Nhóm: xem, đổi, xoá QR. */
  fundQr(groupId: string): string {
    return paths.group(groupId, 'qr')
  },
  /** Danh bạ của Nhóm. */
  roster(groupId: string): string {
    return paths.group(groupId, 'roster')
  },
  /** Chi tiết một Người chơi trong Danh bạ. */
  player(groupId: string, playerId: string): string {
    return paths.group(groupId, 'roster', encodeURIComponent(playerId))
  },
  /** Tab Buổi chơi; có `month` thì mở danh sách của tháng đó. */
  sessions(groupId: string, month?: string): string {
    const base = paths.group(groupId, 'sessions')
    return month ? `${base}?month=${month}` : base
  },
  /** Tab Phí tháng; có `month` thì mở tháng đó. */
  monthlyFees(groupId: string, month?: string): string {
    const base = paths.group(groupId, 'monthly-fees')
    return month ? `${base}?month=${month}` : base
  },
  /** Tab Kho cầu: số quả hiện có, Giá bình quân, lịch sử Kho cầu. */
  shuttleStock(groupId: string): string {
    return paths.group(groupId, 'shuttle-stock')
  },
  /** Ghi Lần nhập cầu mới. */
  newShuttlePurchase(groupId: string): string {
    return paths.group(groupId, 'shuttle-stock', 'purchases', 'new')
  },
  /** Sửa (hoặc xoá) một Lần nhập cầu. */
  shuttlePurchase(groupId: string, purchaseId: string): string {
    return paths.group(groupId, 'shuttle-stock', 'purchases', encodeURIComponent(purchaseId))
  },
  /** Tạo Buổi chơi mới. */
  newSession(groupId: string): string {
    return paths.group(groupId, 'sessions', 'new')
  },
  /** Chi tiết một Buổi chơi. */
  session(groupId: string, sessionId: string): string {
    return paths.group(groupId, 'sessions', encodeURIComponent(sessionId))
  },
  /** Sổ thu chi của Quỹ; có `month` thì mở tháng đó (mặc định tháng hiện tại). */
  ledger(groupId: string, month?: string): string {
    const base = paths.group(groupId, 'ledger')
    return month ? `${base}?month=${month}` : base
  },
  /** Công nợ theo Người chơi. */
  debts(groupId: string): string {
    return paths.group(groupId, 'debts')
  },
  /** Danh sách Giao dịch khác. */
  otherTransactions(groupId: string): string {
    return paths.group(groupId, 'other-transactions')
  },
  /** Ghi Giao dịch khác mới. */
  newOtherTransaction(groupId: string): string {
    return paths.group(groupId, 'other-transactions', 'new')
  },
  /** Sửa (hoặc xoá) một Giao dịch khác. */
  otherTransaction(groupId: string, transactionId: string): string {
    return paths.group(groupId, 'other-transactions', encodeURIComponent(transactionId))
  },
  /** Kiểm quỹ: nhập tiền mặt đếm được, các Điều chỉnh đã ghi. */
  cashCount(groupId: string): string {
    return paths.group(groupId, 'cash-count')
  },
  /** Chi tiết (và xoá) một Điều chỉnh. */
  adjustment(groupId: string, adjustmentId: string): string {
    return paths.group(groupId, 'cash-count', 'adjustments', encodeURIComponent(adjustmentId))
  },
  /** Sửa một Buổi chơi. */
  editSession(groupId: string, sessionId: string): string {
    return paths.group(groupId, 'sessions', encodeURIComponent(sessionId), 'edit')
  },
} as const

/** Mẫu route cho wouter. */
export const routePatterns = {
  newGroup: '/groups/new',
  notifications: '/notifications',
  invitation: '/invitations/:invitationId',
  /** Mọi trang trong một Nhóm. */
  group: '/groups/:groupId/*?',
} as const

/** Mẫu route của một trang trong Nhóm, ví dụ `groupRoute('sessions')` → `/groups/:groupId/sessions`. */
export function groupRoute(...segments: string[]): string {
  return ['/groups/:groupId', ...segments.filter(Boolean)].join('/')
}
