import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { useGroupAccess } from '../../app/invitationsContext'
import { paths } from '../../app/routes'
import type { GroupAccount, Invitation } from '../../domain'
import {
  Button,
  ConfirmSheet,
  Dock,
  Icon,
  IconButton,
  Initials,
  MoreLoader,
  OptionRow,
  Screen,
  SectionTitle,
  Sheet,
  Spinner,
  Tag,
  TopBar,
  formatDayMonthOf,
  useIncrementalList,
  useToast,
} from '../../ui'
import { useMyPlayer } from '../roster/myPlayer'
import { useAccountWrites, useShareInvitation } from './accountWrites'
import { InviteSheet } from './InviteSheet'

/**
 * Tài khoản liên kết (chỉ Thủ quỹ, mở từ trang Tính năng): ai đang vào Nhóm (tên Người chơi và email), các Lời mời
 * đang chờ, nút "Mời vào Nhóm" (Lời mời vào Nhóm). Nút … ở mỗi dòng: Huỷ liên kết, Chia sẻ lại, Huỷ Lời mời.
 */
export function AccountsScreen() {
  const { group, data } = useCurrentGroup()
  const user = useCurrentUser()
  const myPlayer = useMyPlayer()
  const access = useGroupAccess()
  const [inviting, setInviting] = useState(false)
  const [accountActions, setAccountActions] = useState<GroupAccount | null>(null)
  const [invitationActions, setInvitationActions] = useState<Invitation | null>(null)
  const nameOf = (playerId: string) => data.players.find((p) => p.id === playerId)?.name ?? '…'
  const accounts = useIncrementalList(access.accounts, '')
  const invitations = useIncrementalList(access.invitations, '')

  return (
    <Screen withDock>
      <TopBar title="Tài khoản liên kết" backTo={paths.features(group.id)} />
      <div className="pad">
        {!access.ready ? (
          <Spinner label="Đang tải Tài khoản liên kết" />
        ) : (
          <>
            <SectionTitle>Đang vào Nhóm ({access.accounts.length + 1})</SectionTitle>
            <div role="list" aria-label="Đang vào Nhóm">
              <div role="listitem" aria-label={myPlayer?.name ?? 'Bạn'} className="list-row">
                <Initials name={myPlayer?.name ?? 'Bạn'} linked={myPlayer !== undefined} />
                <div className="grow">
                  <b>{myPlayer?.name ?? 'Bạn'}</b> <Tag tone="good">Thủ quỹ</Tag>
                  <small>{user.email}</small>
                </div>
              </div>
              {accounts.shown.map((account) => (
                <div role="listitem" key={account.uid} aria-label={nameOf(account.playerId)} className="list-row">
                  <Initials name={nameOf(account.playerId)} linked />
                  <div className="grow">
                    <b>{nameOf(account.playerId)}</b> <Tag tone="member">Người xem</Tag>
                    <small>{account.email}</small>
                  </div>
                  <IconButton icon="more" label={`Thao tác với ${nameOf(account.playerId)}`} onClick={() => setAccountActions(account)} />
                </div>
              ))}
            </div>
            {accounts.loader && <MoreLoader {...accounts.loader} />}

            <SectionTitle>Lời mời đang chờ ({access.invitations.length})</SectionTitle>
            <div role="list" aria-label="Lời mời đang chờ">
              {invitations.shown.map((invitation) => (
                <div role="listitem" key={invitation.id} aria-label={invitation.email} className="list-row">
                  <span className="round-icon mute" aria-hidden="true">
                    <Icon name="mail" />
                  </span>
                  <div className="grow">
                    <b>{invitation.email}</b>
                    <small>
                      {invitation.kind === 'link'
                        ? `Liên kết với ${invitation.playerName ?? '…'}`
                        : 'Vào Nhóm, tự thêm mình vào Danh bạ'}{' '}
                      · gửi {formatDayMonthOf(invitation.createdAt)}
                    </small>
                  </div>
                  <IconButton icon="more" label={`Thao tác với Lời mời ${invitation.email}`} onClick={() => setInvitationActions(invitation)} />
                </div>
              ))}
            </div>
            {invitations.loader && <MoreLoader {...invitations.loader} />}
            {access.invitations.length === 0 && <p className="note">Không có Lời mời nào đang chờ.</p>}
            <p className="block-note">Chỉ Thủ quỹ thấy trang này và các email.</p>
          </>
        )}
      </div>
      <Dock>
        <Button full variant="primary" icon="plus" onClick={() => setInviting(true)}>
          Mời vào Nhóm
        </Button>
      </Dock>

      <InviteSheet open={inviting} onClose={() => setInviting(false)} />
      <AccountActionsSheet account={accountActions} name={accountActions ? nameOf(accountActions.playerId) : ''} onClose={() => setAccountActions(null)} />
      <InvitationActionsSheet invitation={invitationActions} onClose={() => setInvitationActions(null)} />
    </Screen>
  )
}

/** Nút … của một Người xem: mở trong Danh bạ, Huỷ liên kết (hỏi lại). */
function AccountActionsSheet({ account, name, onClose }: { account: GroupAccount | null; name: string; onClose: () => void }) {
  const { group } = useCurrentGroup()
  const [, navigate] = useLocation()
  const [confirming, setConfirming] = useState<GroupAccount | null>(null)
  return (
    <>
      <Sheet open={account !== null && confirming === null} title={name} onClose={onClose}>
        <OptionRow
          icon="users"
          title="Mở trong Danh bạ"
          onClick={() => {
            if (account) navigate(paths.player(group.id, account.playerId))
            onClose()
          }}
        />
        <OptionRow
          icon="unlink"
          title="Huỷ liên kết"
          subtitle="Không vào được Nhóm nữa; Người chơi giữ nguyên"
          danger
          trailing={null}
          onClick={() => setConfirming(account)}
        />
      </Sheet>
      <UnlinkConfirm
        account={confirming}
        name={name}
        onDone={() => {
          setConfirming(null)
          onClose()
        }}
      />
    </>
  )
}

/** Hỏi lại trước khi Thủ quỹ Huỷ liên kết một Người xem. */
export function UnlinkConfirm({ account, name, onDone }: { account: GroupAccount | null; name: string; onDone: () => void }) {
  const { group } = useCurrentGroup()
  const writes = useAccountWrites()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  return (
    <ConfirmSheet
      open={account !== null}
      title={`Huỷ liên kết ${name}?`}
      message={`${account?.email ?? 'Tài khoản này'} sẽ không vào được ${group.name} nữa. ${name} và lịch sử trong Danh bạ giữ nguyên.`}
      confirmLabel="Huỷ liên kết"
      busy={busy}
      onCancel={onDone}
      onConfirm={() => {
        if (!account) return
        setBusy(true)
        writes
          .unlink(account.uid)
          .then(() => toast(`Đã huỷ liên kết ${name}`))
          .catch(() => toast('Không huỷ liên kết được. Thử lại sau.'))
          .finally(() => {
            setBusy(false)
            onDone()
          })
      }}
    />
  )
}

/** Nút … của một Lời mời đang chờ: Chia sẻ lại, Huỷ Lời mời. */
function InvitationActionsSheet({ invitation, onClose }: { invitation: Invitation | null; onClose: () => void }) {
  const writes = useAccountWrites()
  const share = useShareInvitation()
  const toast = useToast()
  return (
    <Sheet open={invitation !== null} title="Lời mời" onClose={onClose}>
      <OptionRow
        icon="share"
        title="Chia sẻ lại"
        trailing={null}
        onClick={() => {
          if (invitation) share(invitation)
          onClose()
        }}
      />
      <OptionRow
        icon="trash"
        title="Huỷ Lời mời"
        danger
        trailing={null}
        onClick={() => {
          if (invitation) {
            writes.cancel(invitation)
            toast('Đã huỷ Lời mời')
          }
          onClose()
        }}
      />
    </Sheet>
  )
}
