// Nhớ Nhóm mở lần cuối của từng tài khoản, để mở app là vào thẳng Nhóm đó (spec #1, user story 8).
import { readLocal, removeLocal, writeLocal } from '../ui'

const key = (uid: string) => `fwb.lastGroup.${uid}`

/**
 * Nhóm vừa rời khỏi trong lần mở app này (vừa Xoá Nhóm, hoặc vừa thôi vào bằng Huỷ liên kết): danh sách Nhóm có
 * thể chưa kịp cập nhật, nên màn bắt đầu không tự mở lại các Nhóm này.
 */
const goneGroups = new Set<string>()

export function readLastGroupId(uid: string): string | null {
  return readLocal(key(uid))
}

export function rememberLastGroupId(uid: string, groupId: string): void {
  // Mở lại được (vừa Khôi phục, hoặc vào lại Nhóm): không còn là Nhóm vừa rời khỏi.
  goneGroups.delete(groupId)
  writeLocal(key(uid), groupId)
}

/** Quên Nhóm đã nhớ nếu đúng là `groupId` (ví dụ Nhóm không còn mở được). */
export function forgetLastGroupId(uid: string, groupId: string): void {
  if (readLastGroupId(uid) === groupId) removeLocal(key(uid))
}


/** Ghi nhận vừa rời khỏi Nhóm `groupId` và quên nó nếu là Nhóm mở lần cuối. */
export function markGroupGone(uid: string, groupId: string): void {
  goneGroups.add(groupId)
  forgetLastGroupId(uid, groupId)
}

/** Nhóm `groupId` vừa bị rời khỏi trong lần mở app này chưa (`markGroupGone`). */
export function isGroupGone(groupId: string): boolean {
  return goneGroups.has(groupId)
}
