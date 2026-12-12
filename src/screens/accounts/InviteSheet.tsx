import { useState } from 'react'
import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { useGroupAccess } from '../../app/invitationsContext'
import { inviteProblem, normalizeEmail, type Player } from '../../domain'
import { Button, Sheet, TextField, usePresence } from '../../ui'
import { inviteProblemText, invitationMessage, useAccountWrites, useShareInvitation } from './accountWrites'

/**
 * Sheet mời bằng email: kèm `player` là Lời mời Liên kết (mở từ trang Người chơi), không kèm là Lời mời vào Nhóm
 * (trang Tài khoản liên kết). Gửi xong thì chuyển sang bước "Chia sẻ qua Zalo": tin nhắn soạn sẵn, nút Chia sẻ.
 */
export function InviteSheet({ open, player, onClose }: { open: boolean; player?: Player; onClose: () => void }) {
  const present = usePresence(open)
  return present ? <Invite open={open} player={player} onClose={onClose} /> : null
}

function Invite({ open, player, onClose }: { open: boolean; player?: Player; onClose: () => void }) {
  const { group, data } = useCurrentGroup()
  const user = useCurrentUser()
  const access = useGroupAccess()
  const writes = useAccountWrites()
  const share = useShareInvitation()
  const [email, setEmail] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [sent, setSent] = useState<string | null>(null)

  const problem = inviteProblem({
    email,
    playerId: player?.id,
    ownerEmail: user.email,
    ownerId: user.uid,
    players: data.players,
    accounts: access.accounts,
    invitations: access.invitations,
  })

  function send() {
    if (problem) {
      setShowErrors(true)
      return
    }
    writes.invite(email, player)
    setSent(normalizeEmail(email))
  }

  if (sent !== null) {
    return (
      <Sheet
        open={open}
        title="Đã gửi Lời mời"
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>Xong</Button>
            <Button variant="primary" icon="share" onClick={() => share({ groupName: group.name, email: sent })}>
              Chia sẻ
            </Button>
          </>
        }
      >
        <p>
          Lời mời đang chờ <b>{sent}</b>. Họ thấy Lời mời khi đăng nhập app bằng email này.
        </p>
        <p className="note">Nhắn thêm cho họ qua Zalo:</p>
        <p className="quote" data-testid="invitation-message">
          {invitationMessage(group.name, sent)}
        </p>
      </Sheet>
    )
  }

  return (
    <Sheet
      open={open}
      title={player ? `Mời ${player.name} Liên kết` : 'Mời vào Nhóm'}
      onClose={onClose}
      footer={
        <>
          <Button variant="cancel" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="primary" disabled={!access.ready} onClick={send}>
            Gửi Lời mời
          </Button>
        </>
      }
    >
      <TextField
        label="Email Google của người được mời"
        value={email}
        onChange={setEmail}
        placeholder="ten@gmail.com"
        inputMode="email"
        autoComplete="off"
        autoCapitalize="none"
        error={showErrors && problem ? inviteProblemText(problem, player?.name) : undefined}
      />
      <p className="note">
        {player
          ? `Đồng ý thì họ vào ${group.name} với quyền Người xem và là ${player.name} trong Danh bạ: thấy Công nợ, Phí tháng, Buổi chơi của ${player.name}.`
          : `Đồng ý thì họ vào ${group.name} với quyền Người xem và tự nhập tên để thêm mình vào Danh bạ. Muốn Liên kết với Người chơi có sẵn thì mời từ trang của người đó trong Danh bạ.`}
      </p>
    </Sheet>
  )
}
