import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import type { Invitation } from '../../domain'
import { notifyInvitation } from '../../push'
import { Button, Icon, Initials, formatRelativeTime, useToast } from '../../ui'

/** Câu trên thẻ Lời mời: "Tuấn đã mời bạn Liên kết với Người chơi **X**" hoặc "Lan đã mời bạn vào Nhóm". */
function invitationLine(invitation: Invitation): ReactNode {
  return invitation.kind === 'link' ? (
    <>
      {invitation.inviterName} đã mời bạn Liên kết với Người chơi <b>{invitation.playerName}</b>
    </>
  ) : (
    <>{invitation.inviterName} đã mời bạn vào Nhóm</>
  )
}

/**
 * Các Lời mời đang chờ trên màn bắt đầu (kiểu A): thẻ trượt ngang (scroll-snap, mỗi thẻ rộng khoảng 88%), chấm bên
 * dưới cho biết đang ở thẻ nào. Chỉ có một Lời mời thì là một thẻ, không có chấm.
 */
export function InvitationSlider({ invitations }: { invitations: readonly Invitation[] }) {
  const [current, setCurrent] = useState(0)
  if (invitations.length === 1) {
    return (
      <div role="list" aria-label="Lời mời">
        <InvitationCard invitation={invitations[0]!} />
      </div>
    )
  }
  return (
    <>
      <div
        role="list"
        aria-label="Lời mời"
        className="invite-slider"
        onScroll={(event) => {
          const slider = event.currentTarget
          const slide = slider.firstElementChild as HTMLElement | null
          if (!slide) return
          setCurrent(Math.min(invitations.length - 1, Math.round(slider.scrollLeft / (slide.offsetWidth + 10))))
        }}
      >
        {invitations.map((invitation) => (
          <div key={invitation.id} className="invite-slide">
            <InvitationCard invitation={invitation} />
          </div>
        ))}
      </div>
      <div className="slider-dots" aria-hidden="true">
        {invitations.map((invitation, i) => (
          <span key={invitation.id} className={i === current ? 'on' : undefined} />
        ))}
      </div>
    </>
  )
}

/**
 * Thẻ một Lời mời: avatar vuông của Nhóm, câu mời; góc dưới bên trái là tên Nhóm và thời gian (icon đồng hồ),
 * bên phải là Từ chối và Đồng ý (`InvitationActions`).
 */
function InvitationCard({ invitation }: { invitation: Invitation }) {
  return (
    <div role="listitem" aria-label={`Lời mời vào ${invitation.groupName}`} className="card invite-card">
      <div className="invite-card-top">
        <Initials name={invitation.groupName} shape="square" />
        <p className="grow">{invitationLine(invitation)}</p>
      </div>
      <div className="invite-card-foot">
        <span className="invite-meta">
          <span>
            <Icon name="users" />
            {invitation.groupName}
          </span>
          <span>
            <Icon name="clock" />
            {formatRelativeTime(invitation.createdAt)}
          </span>
        </span>
        <InvitationActions invitation={invitation} />
      </div>
    </div>
  )
}

/**
 * Hai nút trả lời một Lời mời đang chờ (thẻ Lời mời, dòng Thông báo): Từ chối (đỏ, toast "Đã từ chối Lời mời của
 * <Thủ quỹ>") và Đồng ý (mở trang Đồng ý Lời mời).
 */
export function InvitationActions({ invitation }: { invitation: Invitation }) {
  const [, navigate] = useLocation()
  const toast = useToast()
  const [declining, setDeclining] = useState(false)

  function decline() {
    setDeclining(true)
    const declined = dataLayer.declineInvitation(invitation.id)
    notifyInvitation(invitation.id, declined)
    declined
      .then(() => toast(`Đã từ chối Lời mời của ${invitation.inviterName}`))
      .catch(() => {
        setDeclining(false)
        toast('Không từ chối được. Thử lại sau.')
      })
  }

  return (
    <>
      <Button size="sm" variant="cancel" busy={declining} onClick={decline}>
        Từ chối
      </Button>
      <Button size="sm" variant="primary" onClick={() => navigate(paths.invitation(invitation.id))}>
        Đồng ý
      </Button>
    </>
  )
}
