import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { linkedPlayer, type Player } from '../../domain'

/** Người chơi Liên kết với Tài khoản đang đăng nhập trong Nhóm đang mở; `undefined` khi chưa Liên kết. */
export function useMyPlayer(): Player | undefined {
  const { data } = useCurrentGroup()
  const { uid } = useCurrentUser()
  return linkedPlayer(data.players, uid)
}
