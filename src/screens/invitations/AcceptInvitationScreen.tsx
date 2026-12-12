import { useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useMyInvitations } from '../../app/invitationsContext'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import { playerNameTaken, type Invitation } from '../../domain'
import { notifyInvitation } from '../../push'
import { Button, Dock, Empty, Icon, Initials, Screen, Spinner, TextField, TopBar, useToast } from '../../ui'

/**
 * Trang Đồng ý Lời mời (kiểu B: trang riêng có bước). Lời mời Liên kết: xem rồi Đồng ý là xong. Lời mời vào Nhóm:
 * Tiếp tục sang bước nhập tên và ghi chú (như form thêm Người chơi, cảnh báo trùng tên), rồi Vào Nhóm; Người chơi
 * mới là Khách. Xong thì mở Tổng quan của Nhóm.
 */
export function AcceptInvitationScreen() {
  const { invitationId } = useParams<{ invitationId: string }>()
  const invitations = useMyInvitations()
  const found = invitations.status === 'ready' ? invitations.invitations.find((i) => i.id === invitationId) : undefined
  // Giữ Lời mời đã thấy: đồng ý xong thì Lời mời rời danh sách đang chờ trước khi kịp chuyển trang.
  const [kept, setKept] = useState<Invitation | undefined>(found)
  if (found && found !== kept) setKept(found)
  const invitation = found ?? kept

  if (!invitation) {
    return (
      <Screen>
        <TopBar title="Lời mời" backTo={paths.home} />
        {invitations.status === 'loading' ? (
          <div className="center full-height">
            <Spinner large label="Đang tải Lời mời" />
          </div>
        ) : (
          <Empty>Lời mời này không còn chờ bạn trả lời.</Empty>
        )}
      </Screen>
    )
  }
  return <Accept invitation={invitation} />
}

function Accept({ invitation }: { invitation: Invitation }) {
  const user = useCurrentUser()
  const [, navigate] = useLocation()
  const toast = useToast()
  const join = invitation.kind === 'join'
  const [step, setStep] = useState<'view' | 'form'>('view')
  const [name, setName] = useState(user.displayName ?? '')
  const [note, setNote] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null)

  // Người được mời chưa đọc được Danh bạ: so với tên các Người chơi lúc mời (ghi trong Lời mời).
  const taken = (invitation.playerNames ?? []).map((playerName, i) => ({ id: String(i), name: playerName, createdAt: 0 }))
  const nameError = !name.trim()
    ? 'Nhập tên của bạn.'
    : playerNameTaken(taken, name)
      ? 'Danh bạ đã có Người chơi tên này. Thêm chữ để phân biệt, ví dụ "Minh (Tú)".'
      : undefined

  function accept() {
    let newPlayer: { name: string; note?: string } | undefined
    if (join) {
      if (nameError) {
        setShowErrors(true)
        return
      }
      newPlayer = { name: name.trim().replace(/\s+/g, ' '), note: note.trim() || undefined }
    }
    setBusy('accept')
    const accepted = dataLayer.acceptInvitation(invitation, newPlayer)
    notifyInvitation(invitation.id, accepted)
    accepted
      .then(() => {
        toast(`Đã vào ${invitation.groupName}`)
        navigate(paths.group(invitation.groupId), { replace: true })
      })
      .catch(() => {
        setBusy(null)
        toast('Không vào được Nhóm. Lời mời có thể đã bị huỷ.')
      })
  }

  function decline() {
    setBusy('decline')
    const declined = dataLayer.declineInvitation(invitation.id)
    notifyInvitation(invitation.id, declined)
    declined
      .then(() => {
        toast(`Đã từ chối Lời mời của ${invitation.inviterName}`)
        navigate(paths.home, { replace: true })
      })
      .catch(() => {
        setBusy(null)
        toast('Không từ chối được. Thử lại sau.')
      })
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    accept()
  }

  return (
    <Screen withDock>
      <TopBar title="Lời mời" backTo={paths.home} onBack={step === 'form' ? () => setStep('view') : undefined} />
      <section className="invite-hero" aria-label="Nhóm mời bạn">
        <Initials name={invitation.groupName} shape="square" />
        <div>
          <b>{invitation.groupName}</b>
          <small>Thủ quỹ: {invitation.inviterName}</small>
        </div>
      </section>
      {join && (
        <ol className="invite-steps" aria-label="Các bước">
          <li className={step === 'view' ? 'on' : undefined} aria-current={step === 'view' ? 'step' : undefined}>
            Xem Lời mời
          </li>
          <li className={step === 'form' ? 'on' : undefined} aria-current={step === 'form' ? 'step' : undefined}>
            Thông tin của bạn
          </li>
        </ol>
      )}
      <div className="pad invite-body">
        {step === 'view' ? (
          <>
            <p>
              {invitation.inviterName} mời bạn vào Nhóm <b>{invitation.groupName}</b>.
            </p>
            {!join && (
              <div className="card soft invite-player">
                <Initials name={invitation.playerName ?? ''} />
                <div className="grow">
                  <small>Liên kết với Người chơi</small>
                  <b>{invitation.playerName}</b>
                </div>
                <span className="link-mark-inline" aria-hidden="true">
                  <Icon name="link" />
                </span>
              </div>
            )}
            <ul className="invite-perms">
              <li>
                <Icon name="eye" />
                Xem Số dư Quỹ, Buổi chơi, Công nợ, Phí tháng, Kho cầu
              </li>
            </ul>
          </>
        ) : (
          <form id="join-form" onSubmit={submit} noValidate>
            <TextField
              label="Tên của bạn trong Danh bạ"
              value={name}
              onChange={setName}
              hint="Mọi người trong Nhóm thấy tên này. Sau này chỉ Thủ quỹ đổi được."
              error={showErrors ? nameError : undefined}
              autoComplete="off"
              maxLength={60}
            />
            <TextField
              label="Ghi chú (không bắt buộc)"
              placeholder="Ví dụ: tay trái, đánh đôi nam"
              value={note}
              onChange={setNote}
              autoComplete="off"
              maxLength={200}
            />
          </form>
        )}
      </div>
      <Dock>
        {step === 'view' ? (
          <>
            <Button full variant="cancel" busy={busy === 'decline'} disabled={busy !== null} onClick={decline}>
              Từ chối
            </Button>
            <Button
              full
              variant="primary"
              busy={busy === 'accept'}
              disabled={busy !== null}
              onClick={join ? () => setStep('form') : accept}
            >
              {join ? 'Tiếp tục' : 'Đồng ý'}
            </Button>
          </>
        ) : (
          <Button full variant="primary" type="submit" form="join-form" busy={busy === 'accept'}>
            Vào Nhóm
          </Button>
        )}
      </Dock>
    </Screen>
  )
}
