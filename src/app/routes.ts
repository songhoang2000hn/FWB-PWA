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
  /** Trang trong một Nhóm: `group(id)` là Tổng quan, `group(id, 'sessions')` là tab Buổi chơi... */
  group(groupId: string, ...segments: string[]): string {
    return ['/groups', encodeURIComponent(groupId), ...segments.filter(Boolean)].join('/')
  },
  /** Sửa Nhóm (tên) và Mở sổ. */
  groupSettings(groupId: string): string {
    return paths.group(groupId, 'settings')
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
  /** Sửa một Buổi chơi. */
  editSession(groupId: string, sessionId: string): string {
    return paths.group(groupId, 'sessions', encodeURIComponent(sessionId), 'edit')
  },
} as const

/** Mẫu route cho wouter. */
export const routePatterns = {
  newGroup: '/groups/new',
  /** Mọi trang trong một Nhóm. */
  group: '/groups/:groupId/*?',
} as const

/** Mẫu route của một trang trong Nhóm, ví dụ `groupRoute('sessions')` → `/groups/:groupId/sessions`. */
export function groupRoute(...segments: string[]): string {
  return ['/groups/:groupId', ...segments.filter(Boolean)].join('/')
}
