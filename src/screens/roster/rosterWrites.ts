// Ghi Người chơi và Kỳ thành viên của Nhóm đang mở. Không chờ server (có thể đang offline): thay đổi
// hiện ngay từ bộ nhớ đệm, chỉ báo lỗi khi server từ chối.
import { useMemo } from 'react'
import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { dataLayer } from '../../data'
import type { YearMonth } from '../../domain'
import { useToast } from '../../ui'

export interface PlayerInput {
  name: string
  /** Ghi chú; rỗng thì không lưu. */
  note?: string
}

export interface RosterWrites {
  /** Thêm Người chơi vào Danh bạ; trả về `id` ngay (kể cả khi offline). */
  createPlayer(input: PlayerInput): string
  updatePlayer(playerId: string, input: PlayerInput): void
  /** Chỉ gọi khi Người chơi chưa được tham chiếu (`isPlayerReferenced`) và chưa Liên kết. */
  removePlayer(playerId: string): void
  /**
   * Liên kết Tài khoản đang đăng nhập với Người chơi `playerId` (chưa Liên kết). Chỉ gọi khi Tài khoản này
   * chưa có Người chơi nào trong Nhóm (`linkedPlayer`).
   */
  linkMe(playerId: string): void
  /** Thêm Người chơi mới (là Khách) Liên kết luôn với Tài khoản đang đăng nhập; điều kiện như `linkMe`. */
  createMyPlayer(name: string): string
  /** Bắt đầu Kỳ thành viên; kiểm tra `membershipProblem` trước khi gọi. */
  startMembership(playerId: string, startMonth: YearMonth, endMonth?: YearMonth | null): string
  /** Sửa tháng của Kỳ thành viên (Rời nhóm, Huỷ Rời nhóm...); kiểm tra `membershipProblem` trước khi gọi. */
  updateMembership(membershipId: string, patch: { startMonth?: YearMonth; endMonth?: YearMonth | null }): void
  removeMembership(membershipId: string): void
}

function cleanPlayer({ name, note }: PlayerInput) {
  const trimmedNote = note?.trim()
  return { name: name.trim().replace(/\s+/g, ' '), note: trimmedNote ? trimmedNote : undefined }
}

/**
 * Các thao tác ghi Danh bạ của Nhóm đang mở (dùng trong khung Nhóm). Dùng lại được ở màn hình
 * khác, ví dụ thêm nhanh Khách mới khi ghi Buổi chơi.
 */
export function useRosterWrites(): RosterWrites {
  const { group } = useCurrentGroup()
  const { uid } = useCurrentUser()
  const toast = useToast()
  const groupId = group.id

  return useMemo(() => {
    const failed = (what: string) => () => toast(`Không lưu được ${what} lên máy chủ.`)
    return {
      createPlayer(input) {
        const { id, committed } = dataLayer.players.create(groupId, cleanPlayer(input))
        committed.catch(failed('Người chơi'))
        return id
      },
      updatePlayer(playerId, input) {
        dataLayer.players.update(groupId, playerId, cleanPlayer(input)).catch(failed('Người chơi'))
      },
      removePlayer(playerId) {
        dataLayer.players.remove(groupId, playerId).catch(() => toast('Không xoá được Người chơi trên máy chủ.'))
      },
      linkMe(playerId) {
        dataLayer.players.update(groupId, playerId, { accountId: uid }).catch(failed('Liên kết'))
      },
      createMyPlayer(name) {
        const { id, committed } = dataLayer.players.create(groupId, { ...cleanPlayer({ name }), accountId: uid })
        committed.catch(failed('Người chơi'))
        return id
      },
      startMembership(playerId, startMonth, endMonth = null) {
        const { id, committed } = dataLayer.memberships.create(groupId, { playerId, startMonth, endMonth })
        committed.catch(failed('Kỳ thành viên'))
        return id
      },
      updateMembership(membershipId, patch) {
        dataLayer.memberships.update(groupId, membershipId, patch).catch(failed('Kỳ thành viên'))
      },
      removeMembership(membershipId) {
        dataLayer.memberships.remove(groupId, membershipId).catch(() => toast('Không xoá được Kỳ thành viên trên máy chủ.'))
      },
    } satisfies RosterWrites
  }, [groupId, uid, toast])
}
