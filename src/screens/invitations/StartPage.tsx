import { useLocation } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useGroups } from '../../app/groupsContext'
import { isGroupGone } from '../../app/lastGroup'
import { useMyInvitations } from '../../app/invitationsContext'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import { Button, Empty, Icon, IconButton, LinkButton, Screen, SectionTitle, Spinner, TopBar, useToast } from '../../ui'
import { DeletedGroupRow, GroupList, splitGroups } from '../groups'
import { InvitationSlider } from './InvitationCards'

/**
 * Màn bắt đầu (kiểu A trong prototype nhánh `prototype/account-linking`): Lời mời đang chờ (thẻ trượt ngang), Nhóm
 * đang vào, Nhóm đã xoá (khi không còn Nhóm đang dùng), nút "Tạo Nhóm mới và làm Thủ quỹ". Chưa có Lời mời và chưa
 * vào Nhóm nào thì hiện email của mình để gửi Thủ quỹ. `unavailable`: mở link một Nhóm không còn quyền vào.
 */
export function StartPage({ unavailable }: { unavailable?: boolean }) {
  const user = useCurrentUser()
  const groups = useGroups()
  const invitations = useMyInvitations()
  const [, navigate] = useLocation()
  const lists = groups.status === 'ready' ? splitGroups(groups.groups) : null
  const active = lists?.active.filter((group) => !isGroupGone(group.id)) ?? []
  const pending = invitations.status === 'ready' ? invitations.invitations : []
  const noGroup = lists !== null && active.length === 0

  return (
    <Screen>
      <TopBar title={unavailable ? 'Không mở được Nhóm' : 'Nhóm của bạn'} />
      <div className="pad">
        {unavailable && <p>Nhóm này không tồn tại hoặc bạn không còn quyền vào.</p>}

        {pending.length > 0 ? (
          <>
            <SectionTitle>Lời mời ({pending.length})</SectionTitle>
            <InvitationSlider invitations={pending} />
          </>
        ) : (
          noGroup && invitations.status !== 'loading' && <EmailHint email={user.email} />
        )}

        <SectionTitle>Nhóm đang vào</SectionTitle>
        {groups.status === 'loading' ? (
          <Spinner label="Đang tải danh sách Nhóm" />
        ) : noGroup ? (
          <Empty>Bạn chưa vào Nhóm nào.</Empty>
        ) : (
          <GroupList />
        )}

        {noGroup && lists.deleted.length > 0 && (
          <>
            <SectionTitle>Nhóm đã xoá</SectionTitle>
            <div role="list" aria-label="Nhóm đã xoá">
              {lists.deleted.map((group) => (
                <DeletedGroupRow key={group.id} group={group} onRestored={(restored) => navigate(paths.group(restored.id), { replace: true })} />
              ))}
            </div>
          </>
        )}

        <Button full variant="dashed" icon="plus" style={{ marginTop: 16 }} onClick={() => navigate(paths.newGroup)}>
          Tạo Nhóm mới và làm Thủ quỹ
        </Button>
        {noGroup && (
          <div style={{ marginTop: 16 }}>
            <LinkButton onClick={() => dataLayer.signOut()}>Đăng xuất</LinkButton>
          </div>
        )}
      </div>
    </Screen>
  )
}

/** Chưa có Lời mời: email của mình kèm nút sao chép, để gửi cho Thủ quỹ nhờ mời. */
function EmailHint({ email }: { email: string | null }) {
  const toast = useToast()
  if (!email) return null
  return (
    <div className="card soft email-hint">
      <p>Chưa có Lời mời nào. Muốn xem quỹ của nhóm đang chơi, hãy nhờ Thủ quỹ mời email:</p>
      <div className="email-hint-row">
        <span className="link-mark-inline" aria-hidden="true">
          <Icon name="mail" />
        </span>
        <b className="grow" data-testid="my-email">
          {email}
        </b>
        <IconButton
          icon="copy"
          label="Sao chép email"
          onClick={() =>
            navigator.clipboard
              .writeText(email)
              .then(() => toast('Đã sao chép email'))
              .catch(() => toast('Không sao chép được email.'))
          }
        />
      </div>
    </div>
  )
}
