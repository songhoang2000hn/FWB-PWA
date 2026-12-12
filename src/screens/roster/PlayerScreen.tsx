import { useState } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { isPlayerReferenced, membershipStatus, playerHistory, type Membership, type Player } from '../../domain'
import {
  Button,
  ConfirmDelete,
  Icon,
  IconButton,
  ListRow,
  OptionRow,
  Screen,
  Panel,
  Initials,
  Tag,
  TopBar,
  formatDate,
  formatDayMonth,
  formatMonth,
  formatVnd,
  formatWeekday,
  useToast,
  useGoBack,
  Empty,
} from '../../ui'
import { MembershipActionsSheet, MembershipFormSheet } from './MembershipSheets'
import { PlayerFormSheet } from './PlayerFormSheet'
import { playTimeText } from '../sessions/sessionText'
import { debtItemText, membershipRange, membershipStatusText, participantStatusText } from './rosterText'
import { useRosterWrites } from './rosterWrites'
import { useMyPlayer } from './myPlayer'

/** Chi tiết một Người chơi: tư cách, Tài khoản Liên kết, Công nợ, Kỳ thành viên, Buổi chơi, Phí tháng (user story 26). */
export function PlayerScreen() {
  const { playerId } = useParams<{ playerId: string }>()
  const { group, data } = useCurrentGroup()
  const player = data.players.find((p) => p.id === playerId)
  const back = paths.roster(group.id)

  if (!player) {
    return (
      <Screen>
        <TopBar title="Người chơi" backTo={back} />
        <Empty>Không tìm thấy Người chơi này trong Danh bạ.</Empty>
      </Screen>
    )
  }
  return <PlayerDetail key={player.id} player={player} back={back} />
}

function PlayerDetail({ player, back }: { player: Player; back: string }) {
  const { group, data, ledger, today } = useCurrentGroup()
  const month = today.slice(0, 7)
  const [, navigate] = useLocation()
  const goBack = useGoBack()
  const writes = useRosterWrites()
  const toast = useToast()
  const [editing, setEditing] = useState(false)
  const [actionsOpen, setActionsOpen] = useState(false)
  const [membershipForm, setMembershipForm] = useState<{ membership?: Membership } | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const status = membershipStatus(data.memberships, player.id, month)
  const history = playerHistory(data, ledger, player.id)
  const referenced = isPlayerReferenced(data, player.id)
  const user = useCurrentUser()
  const isMine = player.accountId === user.uid
  const hasOpenMembership = status.kind === 'member' || status.kind === 'upcoming'

  return (
    <Screen>
      <TopBar
        title={player.name}
        backTo={back}
        actions={<IconButton icon="edit" label="Sửa tên Người chơi" onClick={() => setEditing(true)} />}
      />
      <div className="pad">
        <div className="card">
          <Tag tone={status.kind === 'member' ? 'member' : status.kind === 'upcoming' ? 'neutral' : 'guest'}>
            {status.kind === 'member' ? 'Thành viên cố định' : status.kind === 'upcoming' ? 'Sắp vào' : 'Khách'}
          </Tag>
          <p data-testid="membership-status" style={{ margin: '6px 0 12px' }}>{membershipStatusText(status)}</p>
          {player.note && <p className="note">{player.note}</p>}
          {hasOpenMembership ? (
            <Button full onClick={() => setActionsOpen(true)}>
              {status.kind === 'upcoming'
                ? 'Huỷ thêm Thành viên cố định'
                : status.membership.endMonth !== null
                  ? 'Huỷ Rời nhóm'
                  : 'Rời nhóm'}
            </Button>
          ) : (
            <Button full variant="primary" icon="plus" onClick={() => setMembershipForm({})}>
              Bắt đầu Kỳ thành viên
            </Button>
          )}
        </div>

        <AccountPanel player={player} />

        <Panel
          icon="alert"
          title="Công nợ hiện tại"
          label="Công nợ hiện tại"
          aside={
            history.debt && (
              <span className="amount owed" data-testid="player-debt">
                {formatVnd(history.debt.total)}
              </span>
            )
          }
        >
          {history.debt ? (
            history.debt.items.map((item, i) => (
              <ListRow key={i} title={debtItemText(item, ledger.sessions)} trailing={<span className="amount">{formatVnd(item.amount)}</span>} />
            ))
          ) : (
            <p className="panel-note" data-testid="player-debt">
              Không nợ Quỹ.
            </p>
          )}
        </Panel>

        <Panel icon="users" title="Kỳ thành viên" label="Khối Kỳ thành viên">
          <div role="list" aria-label="Kỳ thành viên">
            {history.memberships.map((m) => (
              <div role="listitem" key={m.id}>
                <OptionRow
                  title={membershipRange(m)}
                  subtitle={m.endMonth === null ? 'Chưa Rời nhóm' : `Rời nhóm sau ${formatMonth(m.endMonth).toLowerCase()}`}
                  onClick={() => setMembershipForm({ membership: m })}
                />
              </div>
            ))}
          </div>
          {history.memberships.length === 0 && <p className="panel-note">Chưa từng là Thành viên cố định.</p>}
        </Panel>

        <Panel
          icon="sessions"
          title="Buổi chơi đã tham gia"
          label="Khối Buổi chơi đã tham gia"
          aside={<span className="panel-count">{history.sessions.length}</span>}
        >
          {/* Ngày kèm Giờ chơi như danh sách Buổi chơi (`10/12 · 18:30–20:30`); Buổi chơi khác năm nay thì ghi
              cả năm. Giờ chơi không bị ngắt dòng giữa chừng. */}
          <div role="list" aria-label="Buổi chơi đã tham gia">
            {history.sessions.map(({ sessionId, date, playTime, unsettled, share }) => (
              <div role="listitem" key={sessionId} className="list-row row-link">
                <Initials text={formatWeekday(date)} tone={isWeekend(date) ? 'weekend' : 'weekday'} shape="square" />
                <button type="button" className="row-button" onClick={() => navigate(paths.session(group.id, sessionId))}>
                  <b>
                    {date.slice(0, 4) === today.slice(0, 4) ? formatDayMonth(date) : formatDate(date)} ·{' '}
                    <span style={{ whiteSpace: 'nowrap' }}>{playTimeText(playTime)}</span>
                  </b>{' '}
                  <Tag tone={share.role === 'member' ? 'member' : 'guest'}>{share.role === 'member' ? 'Cố định' : 'Khách'}</Tag>{' '}
                  {unsettled && <Tag tone="warn">Chưa chốt cầu</Tag>}
                  <small>{sessionSubtitle(share.status, share.role, share.amountDue, share.paid, unsettled)}</small>
                </button>
                <span className="amount">{formatVnd(share.share)}</span>
              </div>
            ))}
          </div>
          {history.sessions.length === 0 && <p className="panel-note">Chưa tham gia Buổi chơi nào.</p>}
        </Panel>

        <Panel
          icon="monthlyFees"
          title="Phí tháng đã đóng"
          label="Khối Phí tháng đã đóng"
          aside={<span className="panel-count">{history.monthlyFeesPaid.length}</span>}
        >
          <div role="list" aria-label="Phí tháng đã đóng">
            {history.monthlyFeesPaid.map((fee) => (
              <div role="listitem" key={fee.month}>
                <ListRow
                  title={<b>{formatMonth(fee.month)}</b>}
                  subtitle={`Đóng ngày ${formatDate(fee.paidOn)}`}
                  trailing={<span className="amount in">{fee.amount === null ? 'Chưa có mức' : formatVnd(fee.amount)}</span>}
                />
              </div>
            ))}
          </div>
          {history.monthlyFeesPaid.length === 0 && <p className="panel-note">Chưa đóng Phí tháng nào.</p>}
        </Panel>

        <div style={{ marginTop: 24 }}>
          {isMine ? (
            <OptionRow
              icon="trash"
              title="Xoá Người chơi"
              subtitle="Không xoá được Người chơi của Thủ quỹ."
              danger
              disabled
              trailing={null}
            />
          ) : referenced ? (
            <p className="note">
              Không xoá được Người chơi đã có trong Kỳ thành viên, Buổi chơi hoặc Phí tháng. Muốn thôi là Thành viên cố
              định thì dùng Rời nhóm; lịch sử được giữ nguyên.
            </p>
          ) : (
            <OptionRow icon="trash" title="Xoá Người chơi" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
          )}
        </div>
      </div>

      <PlayerFormSheet open={editing} player={player} onClose={() => setEditing(false)} />
      <MembershipActionsSheet playerId={actionsOpen ? player.id : null} onClose={() => setActionsOpen(false)} />
      <MembershipFormSheet
        open={membershipForm !== null}
        playerId={player.id}
        membership={membershipForm?.membership}
        onClose={() => setMembershipForm(null)}
      />
      <ConfirmDelete
        open={confirmingDelete}
        what={player.name}
        consequence={`${player.name} sẽ bị xoá khỏi Danh bạ.`}
        onConfirm={() => {
          goBack(back)
          writes.removePlayer(player.id)
          toast(`Đã xoá ${player.name}`)
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}

/**
 * Khối Tài khoản: Liên kết của Người chơi này. Người chơi của Thủ quỹ thì hiện "Tài khoản của bạn" kèm
 * email, không Huỷ liên kết được. Người chơi chưa Liên kết thì Thủ quỹ chưa có Liên kết trong Nhóm bấm
 * "Đây là tôi" để tự Liên kết.
 */
function AccountPanel({ player }: { player: Player }) {
  const user = useCurrentUser()
  const myPlayer = useMyPlayer()
  const writes = useRosterWrites()
  const toast = useToast()
  const linked = player.accountId !== undefined
  const mine = player.accountId === user.uid

  return (
    <Panel
      icon="users"
      title="Tài khoản"
      label="Khối Tài khoản"
      aside={
        linked && (
          <span className="link-mark-inline" role="img" aria-label="Đã Liên kết">
            <Icon name="link" />
          </span>
        )
      }
    >
      {mine ? (
        <div className="list-row">
          <span className="round-icon" aria-hidden="true">
            <Icon name="link" />
          </span>
          <div className="grow">
            <b>Tài khoản của bạn</b>
            <small>{user.email}</small>
          </div>
          <Tag tone="good">Thủ quỹ</Tag>
        </div>
      ) : linked ? (
        <p className="panel-note">Đã Liên kết với một Tài khoản khác.</p>
      ) : (
        <>
          <p className="panel-note">Chưa có Tài khoản nào Liên kết với {player.name}.</p>
          {!myPlayer && (
            <Button
              full
              icon="link"
              onClick={() => {
                writes.linkMe(player.id)
                toast(`Đã Liên kết bạn với ${player.name}`)
              }}
            >
              Đây là tôi
            </Button>
          )}
        </>
      )}
    </Panel>
  )
}

function isWeekend(date: string): boolean {
  const weekday = formatWeekday(date)
  return weekday === 'T7' || weekday === 'CN'
}

function sessionSubtitle(
  status: Parameters<typeof participantStatusText>[0],
  role: 'member' | 'guest',
  amountDue: number,
  paid: boolean,
  unsettled: boolean,
): string {
  const parts = [participantStatusText(status)]
  if (unsettled) parts.push('Phần chia tạm tính')
  else if (amountDue > 0 && role === 'guest' && status !== 'absentNotCounted') parts.push(paid ? 'Đã trả' : 'Chưa trả')
  else if (amountDue > 0) parts.push(paid ? 'Đã hoàn lại Chi phí riêng' : 'Chưa hoàn lại Chi phí riêng')
  return parts.join(' · ')
}
