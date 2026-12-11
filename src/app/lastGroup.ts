// Nhớ Nhóm mở lần cuối của từng tài khoản, để mở app là vào thẳng Nhóm đó (spec #1, user story 8).
import { readLocal, removeLocal, writeLocal } from '../ui'

const key = (uid: string) => `fwb.lastGroup.${uid}`

export function readLastGroupId(uid: string): string | null {
  return readLocal(key(uid))
}

export function rememberLastGroupId(uid: string, groupId: string): void {
  writeLocal(key(uid), groupId)
}

/** Quên Nhóm đã nhớ nếu đúng là `groupId` (ví dụ Nhóm không còn mở được). */
export function forgetLastGroupId(uid: string, groupId: string): void {
  if (readLastGroupId(uid) === groupId) removeLocal(key(uid))
}
