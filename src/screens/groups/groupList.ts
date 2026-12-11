import type { Group } from '../../data'

/** Nhóm đang dùng và Nhóm đã xoá của Thủ quỹ (bộ lọc "Đang dùng | Đã xoá" trên màn Các Nhóm). */
export interface GroupLists {
  active: Group[]
  deleted: Group[]
}

/**
 * Tách Nhóm đang dùng (giữ thứ tự đầu vào) và Nhóm đã xoá (có `deletedAt`, xoá gần nhất đứng đầu).
 * Mọi danh sách Nhóm của app (tab Thêm, sheet Chọn Nhóm, màn bắt đầu) chỉ dùng phần `active`.
 */
export function splitGroups(groups: readonly Group[]): GroupLists {
  return {
    active: groups.filter((group) => group.deletedAt === undefined),
    deleted: groups.filter((group) => group.deletedAt !== undefined).sort((a, b) => b.deletedAt! - a.deletedAt!),
  }
}

/** Lọc Nhóm theo tên (`query`, không phân biệt hoa thường, bỏ khoảng trắng thừa), giữ nguyên thứ tự. */
export function filterGroups(groups: readonly Group[], query: string): Group[] {
  const q = query.trim().toLocaleLowerCase('vi')
  return groups.filter((group) => !q || group.name.toLocaleLowerCase('vi').includes(q))
}

/**
 * Các Nhóm hiện trong danh sách: lọc theo tên (`query`, không phân biệt hoa thường), Nhóm đang xem đứng
 * đầu, còn lại theo tên A–Z kiểu tiếng Việt.
 */
export function visibleGroups(groups: readonly Group[], currentGroupId: string | undefined, query: string): Group[] {
  const matched = filterGroups(groups, query)
  const current = matched.filter((group) => group.id === currentGroupId)
  const others = matched.filter((group) => group.id !== currentGroupId).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return [...current, ...others]
}
