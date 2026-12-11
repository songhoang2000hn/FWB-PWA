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
