// Ghi Lời mời và Huỷ liên kết của Nhóm đang mở (issue #64). Tạo, huỷ Lời mời không chờ server (hiện ngay từ bộ
// nhớ đệm); Huỷ liên kết chờ server vì Security Rules kiểm tra cả batch. Server nhận Lời mời mới hoặc Người xem tự
// Huỷ liên kết thì báo Worker gửi push (issue #66).
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { useCurrentUser } from '../../app/authContext'
import { dataLayer } from '../../data'
import type { Invitation, InviteProblem, Player } from '../../domain'
import { notifyInvitation } from '../../push'
import { useToast } from '../../ui'
import { useMyPlayer } from '../roster/myPlayer'

export interface AccountWrites {
  /**
   * Tạo Lời mời cho `email`: kèm `player` là Lời mời Liên kết, không kèm là Lời mời vào Nhóm. Kiểm tra
   * `inviteProblem` trước khi gọi. Trả về id Lời mời.
   */
  invite(email: string, player?: Player): string
  /** Huỷ một Lời mời đang chờ. */
  cancel(invitation: Invitation): void
  /** Huỷ liên kết Người xem `uid` (Thủ quỹ làm, hoặc Người xem tự làm). Promise xong khi server đã nhận. */
  unlink(uid: string): Promise<void>
}

/** Các thao tác Lời mời và Huỷ liên kết trong Nhóm đang mở. */
export function useAccountWrites(): AccountWrites {
  const { group, data } = useCurrentGroup()
  const myPlayer = useMyPlayer()
  const toast = useToast()
  const me = useCurrentUser().uid
  const groupId = group.id
  const groupName = group.name
  // Tên hiển thị luôn là tên Người chơi; Thủ quỹ chưa Liên kết (Nhóm cũ) thì ghi "Thủ quỹ", không dùng tên Google.
  const inviterName = myPlayer?.name ?? 'Thủ quỹ'
  const playerNames = useMemo(() => data.players.map((p) => p.name), [data.players])

  return useMemo(
    () =>
      ({
        invite(email, player) {
          const { id, committed } = dataLayer.createInvitation({
            groupId,
            groupName,
            inviterName,
            email,
            ...(player ? { kind: 'link', playerId: player.id, playerName: player.name } : { kind: 'join', playerNames }),
          })
          committed.catch(() => toast('Không lưu được Lời mời lên máy chủ.'))
          notifyInvitation(id, committed)
          return id
        },
        cancel(invitation) {
          dataLayer.cancelInvitation(invitation.id).catch(() => toast('Không huỷ được Lời mời trên máy chủ.'))
        },
        async unlink(uid) {
          const invitationId = await dataLayer.unlinkAccount(groupId, uid)
          // Thủ quỹ Huỷ liên kết người khác (`removed`) không tạo Thông báo, nên không cần push.
          if (uid === me) notifyInvitation(invitationId)
        },
      }) satisfies AccountWrites,
    [groupId, groupName, inviterName, playerNames, toast, me],
  )
}

/** Tin nhắn gửi người được mời (qua Zalo…): link app và lời nhắc đăng nhập bằng đúng email được mời. */
export function invitationMessage(groupName: string, email: string, appUrl: string = location.origin): string {
  return `Mình đã mời bạn vào Nhóm ${groupName} trên app Quỹ cầu lông FWB. Mở ${appUrl} và đăng nhập Google bằng ${email} để nhận Lời mời.`
}

/** Chia sẻ tin nhắn mời qua bảng chia sẻ của máy; trình duyệt không hỗ trợ thì sao chép tin nhắn. */
export function useShareInvitation(): (invitation: Pick<Invitation, 'groupName' | 'email'>) => void {
  const toast = useToast()
  return (invitation) => {
    const text = invitationMessage(invitation.groupName, invitation.email)
    if (typeof navigator.share === 'function') {
      navigator.share({ text }).catch((error: unknown) => {
        // Người dùng đóng bảng chia sẻ thì thôi; lỗi khác thì sao chép.
        if (error instanceof DOMException && error.name === 'AbortError') return
        copy(text)
      })
      return
    }
    copy(text)
  }

  function copy(text: string) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast('Đã sao chép tin nhắn mời'))
      .catch(() => toast('Không sao chép được tin nhắn.'))
  }
}

/** Câu báo lỗi khi không tạo được Lời mời. */
export function inviteProblemText(problem: InviteProblem, playerName?: string): string {
  switch (problem.kind) {
    case 'invalidEmail':
      return 'Email chưa đúng.'
    case 'alreadyInGroup':
      return problem.playerName ? `Email này đã vào Nhóm (Liên kết với ${problem.playerName}).` : 'Email này đã vào Nhóm.'
    case 'alreadyInvited':
      return 'Email này đang có Lời mời chờ trả lời.'
    case 'playerLinked':
      return `${playerName ?? 'Người chơi này'} đã Liên kết với một Tài khoản.`
    case 'playerInvited':
      return `${playerName ?? 'Người chơi này'} đang có Lời mời chờ (${problem.email}). Huỷ Lời mời đó trước.`
  }
}
