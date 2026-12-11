import type { Group } from '../../data'

/** Nhóm đang dùng và Nhóm đã xoá của Thủ quỹ (bộ lọc "Đang dùng | Đã xoá" trên màn Các Nhóm). */
export interface GroupLists {
  active: Group[]
  deleted: Group[]
}

/**
 * Tách Nhóm đang dùng và Nhóm đã xoá. Chưa có Xoá Nhóm (issue #47) nên mọi Nhóm đều đang dùng; khi có
 * Xoá Nhóm thì chỉ cần tách ở đây, màn Các Nhóm tự hiện bộ lọc khi có Nhóm đã xoá.
 */
export function splitGroups(groups: readonly Group[]): GroupLists {
  return { active: [...groups], deleted: [] }
}

/**
 * Các Nhóm hiện trong danh sách: lọc theo tên (`query`, không phân biệt hoa thường), Nhóm đang xem đứng
 * đầu, còn lại theo tên A–Z kiểu tiếng Việt.
 */
export function visibleGroups(groups: readonly Group[], currentGroupId: string | undefined, query: string): Group[] {
  const q = query.trim().toLocaleLowerCase('vi')
  const matched = groups.filter((group) => !q || group.name.toLocaleLowerCase('vi').includes(q))
  const current = matched.filter((group) => group.id === currentGroupId)
  const others = matched.filter((group) => group.id !== currentGroupId).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return [...current, ...others]
}
