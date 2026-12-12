import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useGroupAccess } from '../../app/invitationsContext'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { membershipStatus, pendingInvitationOf, type MembershipStatus, type Player } from '../../domain'
import {
  Button,
  Dock,
  Icon,
  IconButton,
  MoreLoader,
  Screen,
  SearchInput,
  SectionTitle,
  Tag,
  TopBar,
  formatMonth,
  Initials,
  Empty,
  useIncrementalList,
} from '../../ui'
import { AddMemberSheet, MembershipActionsSheet } from './MembershipSheets'
import { PlayerFormSheet } from './PlayerFormSheet'
import { membershipStatusText } from './rosterText'

/**
 * Danh bạ: Thành viên cố định của tháng hiện tại và những người còn lại (user story 25); thêm
 * Người chơi, thêm Thành viên cố định, Rời nhóm. Người xem chỉ xem (không có Dock, không có nút …).
 */
export function RosterScreen() {
  const { group, data, today } = useCurrentGroup()
  const { uid } = useCurrentUser()
  const canWrite = useCanWrite()
  // Lời mời đang chờ chỉ Thủ quỹ đọc được: Người xem nhận danh sách rỗng nên không thấy icon đồng hồ cát.
  const { invitations } = useGroupAccess()
  const month = today.slice(0, 7)
  const [, navigate] = useLocation()
  const [query, setQuery] = useState('')
  const [addingPlayer, setAddingPlayer] = useState(false)
  const [addingMember, setAddingMember] = useState(false)
  const [actionsFor, setActionsFor] = useState<string | null>(null)

  const q = query.trim().toLocaleLowerCase('vi')
  const rows = data.players
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    .map((player) => ({ player, status: membershipStatus(data.memberships, player.id, month) }))
  const members = rows.filter((r) => r.status.kind === 'member')
  const others = rows.filter((r) => r.status.kind !== 'member')
  // Hiện dần cả trang như một danh sách: hết Thành viên cố định mới tới Người chơi khác. Đổi ô tìm thì bắt
  // đầu lại từ 20 dòng đầu.
  const list = useIncrementalList([...members, ...others], q)
  const shownMembers = list.shown.slice(0, members.length)
  const shownOthers = list.shown.slice(members.length)
  const membersCut = shownMembers.length < members.length

  const open = (player: Player) => navigate(paths.player(group.id, player.id))

  return (
    <Screen withDock>
      <TopBar title="Danh bạ" backTo={paths.features(group.id)} />
      <div className="pad">
        {data.players.length > 0 && (
          <SearchInput label="Tìm Người chơi" placeholder="Tìm tên" value={query} onChange={setQuery} />
        )}

        <SectionTitle>
          Thành viên cố định · {formatMonth(month)} ({members.length})
        </SectionTitle>
        <div role="list" aria-label="Thành viên cố định">
          {shownMembers.map(({ player, status }) => (
            <PlayerRow
              key={player.id}
              player={player}
              status={status}
              me={player.accountId === uid}
              invited={pendingInvitationOf(invitations, player.id) !== undefined}
              onOpen={open}
              onActions={canWrite ? setActionsFor : undefined}
            />
          ))}
        </div>
        {membersCut && list.loader && <MoreLoader {...list.loader} />}
        {members.length === 0 && <Empty>{q ? 'Không có ai tên như vậy.' : 'Tháng này chưa có Thành viên cố định.'}</Empty>}

        <SectionTitle>Người chơi khác ({others.length})</SectionTitle>
        <div role="list" aria-label="Người chơi khác">
          {shownOthers.map(({ player, status }) => (
            <PlayerRow
              key={player.id}
              player={player}
              status={status}
              me={player.accountId === uid}
              invited={pendingInvitationOf(invitations, player.id) !== undefined}
              onOpen={open}
              onActions={canWrite ? setActionsFor : undefined}
            />
          ))}
        </div>
        {!membersCut && list.loader && <MoreLoader {...list.loader} />}
        {others.length === 0 && <Empty>{q ? 'Không có ai tên như vậy.' : 'Chưa có Khách nào trong Danh bạ.'}</Empty>}
      </div>

      {canWrite && (
        <Dock>
          <Button full icon="plus" aria-label="Thêm Người chơi giao lưu" onClick={() => setAddingPlayer(true)}>
            Giao lưu
          </Button>
          <Button full variant="primary" icon="plus" aria-label="Thêm Thành viên cố định" onClick={() => setAddingMember(true)}>
            Cố định
          </Button>
        </Dock>
      )}

      <PlayerFormSheet
        open={addingPlayer}
        initialName={query.trim()}
        onClose={() => setAddingPlayer(false)}
        onSaved={() => setQuery('')}
      />
      <AddMemberSheet open={addingMember} onClose={() => setAddingMember(false)} />
      <MembershipActionsSheet playerId={actionsFor} onClose={() => setActionsFor(null)} />
    </Screen>
  )
}

const TAGS: Record<MembershipStatus['kind'], { tone: 'member' | 'guest' | 'neutral'; label: string }> = {
  member: { tone: 'member', label: 'Cố định' },
  upcoming: { tone: 'neutral', label: 'Sắp vào' },
  left: { tone: 'guest', label: 'Khách' },
  guest: { tone: 'guest', label: 'Khách' },
}

/**
 * Một dòng Danh bạ. Người chơi đã Liên kết có icon Liên kết trên avatar, đang có Lời mời chờ thì icon đồng hồ cát mờ
 * (chỉ Thủ quỹ thấy); dòng của chính mình (Liên kết với Tài khoản đang đăng nhập) có thêm tag "Bạn".
 */
function PlayerRow({
  player,
  status,
  me,
  invited,
  onOpen,
  onActions,
}: {
  player: Player
  status: MembershipStatus
  me: boolean
  invited: boolean
  onOpen: (player: Player) => void
  /** Không có (Người xem) thì không có nút …. */
  onActions?: (playerId: string) => void
}) {
  const tag = TAGS[status.kind]
  const hasActions = onActions && (status.kind === 'member' || status.kind === 'upcoming')
  return (
    <div role="listitem" className="list-row row-link">
      <Initials name={player.name} linked={player.accountId !== undefined} pending={invited} />
      <button type="button" className="row-button" onClick={() => onOpen(player)}>
        <b>{player.name}</b> <Tag tone={tag.tone}>{tag.label}</Tag>
        {me && (
          <>
            {' '}
            <Tag>Bạn</Tag>
          </>
        )}
        <small>
          {membershipStatusText(status)}
          {player.note ? ` · ${player.note}` : ''}
        </small>
      </button>
      {hasActions && <IconButton icon="more" label={`Thao tác với ${player.name}`} onClick={() => onActions(player.id)} />}
      {/* Mũi tên cho biết bấm được để xem chi tiết; vùng bấm của nút tên phủ cả dòng (`.row-link`). */}
      <span className="row-chevron" aria-hidden="true">
        <Icon name="chevron" />
      </span>
    </div>
  )
}
