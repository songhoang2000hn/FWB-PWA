// Liên kết của Thủ quỹ (issue #63): Người chơi của chính mình trong Danh bạ. Nhóm tạo sau tính năng này đã có
// sẵn Người chơi đó (ghi cùng lúc tạo Nhóm); Nhóm cũ thì Tổng quan hiện gợi ý "Bạn là ai trong Danh bạ?" để
// Thủ quỹ chọn một Người chơi chưa Liên kết hoặc thêm mình vào Danh bạ.
import { useState } from 'react'
import { useCurrentUser } from '../../app/authContext'
import { useCurrentGroup } from '../../app/groupLedger'
import { useGroupAccess } from '../../app/invitationsContext'
import { membershipStatus, pendingInvitationOf, playerNameTaken } from '../../domain'
import {
  Button,
  Empty,
  Icon,
  IconButton,
  Initials,
  MoreLoader,
  SearchInput,
  Sheet,
  TextField,
  readLocal,
  useIncrementalList,
  usePresence,
  useToast,
  writeLocal,
} from '../../ui'
import { useMyPlayer } from './myPlayer'
import { membershipStatusText } from './rosterText'
import { useRosterWrites } from './rosterWrites'

/** Gợi ý Liên kết đã bị ẩn (nút X) cho Nhóm này trên máy này chưa. */
const hiddenKey = (groupId: string) => `fwb.selfLinkHidden.${groupId}`

/**
 * Gợi ý "Bạn là ai trong Danh bạ?" trên Tổng quan: chỉ hiện khi Thủ quỹ chưa có Người chơi Liên kết trong
 * Nhóm (Nhóm tạo trước khi có Liên kết) và chưa bấm X ẩn gợi ý ở Nhóm này trên máy này.
 */
export function SelfLinkBanner() {
  const { group } = useCurrentGroup()
  const myPlayer = useMyPlayer()
  const [hidden, setHidden] = useState(() => readLocal(hiddenKey(group.id)) === '1')
  const [picking, setPicking] = useState(false)

  return (
    <>
      {!myPlayer && !hidden && (
        <section className="link-banner" aria-label="Gợi ý Liên kết">
          <Icon name="link" />
          <div className="grow">
            <b>Bạn là ai trong Danh bạ?</b>
            <small>Liên kết tài khoản này với Người chơi của bạn để Danh bạ biết đâu là bạn.</small>
            <Button size="sm" variant="primary" onClick={() => setPicking(true)}>
              Chọn trong Danh bạ
            </Button>
          </div>
          <IconButton
            icon="close"
            label="Ẩn gợi ý Liên kết"
            onClick={() => {
              writeLocal(hiddenKey(group.id), '1')
              setHidden(true)
            }}
          />
        </section>
      )}
      <SelfLinkSheet open={picking} onClose={() => setPicking(false)} />
    </>
  )
}

/** Sheet chọn Người chơi của mình: một Người chơi chưa Liên kết, hoặc thêm mình vào Danh bạ. */
export function SelfLinkSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const present = usePresence(open)
  return present ? <SelfLink open={open} onClose={onClose} /> : null
}

/** Lựa chọn trong sheet: một Người chơi có sẵn, hoặc `'new'` là thêm mình vào Danh bạ. */
type Pick = { playerId: string } | 'new'

function SelfLink({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, today } = useCurrentGroup()
  const user = useCurrentUser()
  const writes = useRosterWrites()
  const toast = useToast()
  const { invitations } = useGroupAccess()
  const [query, setQuery] = useState('')
  const [pick, setPick] = useState<Pick | null>(null)
  const [newName, setNewName] = useState(user.displayName ?? '')
  const [showErrors, setShowErrors] = useState(false)
  const month = today.slice(0, 7)

  const q = query.trim().toLocaleLowerCase('vi')
  const rows = data.players
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const list = useIncrementalList(rows, q)

  const trimmedName = newName.trim()
  const nameError = !trimmedName
    ? 'Nhập tên của bạn.'
    : playerNameTaken(data.players, trimmedName)
      ? `Danh bạ đã có ${trimmedName}. Chọn ở danh sách trên.`
      : undefined

  function confirm() {
    if (pick === null) return
    if (pick === 'new') {
      if (nameError) {
        setShowErrors(true)
        return
      }
      writes.createMyPlayer(trimmedName)
      toast(`Đã Liên kết bạn với ${trimmedName.replace(/\s+/g, ' ')}`)
    } else {
      writes.linkMe(pick.playerId)
      toast(`Đã Liên kết bạn với ${data.players.find((p) => p.id === pick.playerId)?.name ?? 'Người chơi'}`)
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      title="Bạn là ai trong Danh bạ?"
      onClose={onClose}
      footer={
        <Button variant="primary" full disabled={pick === null} onClick={confirm}>
          Liên kết
        </Button>
      }
    >
      {data.players.length > 0 && <SearchInput label="Tìm Người chơi" placeholder="Tìm tên" value={query} onChange={setQuery} />}
      <div role="radiogroup" aria-label="Người chơi của bạn" style={{ marginTop: 8 }}>
        {list.shown.map((p) => {
          const taken = p.accountId !== undefined
          // Đang có Lời mời Liên kết chờ người khác trả lời thì cũng không chọn được.
          const invited = !taken && pendingInvitationOf(invitations, p.id) !== undefined
          const selected = pick !== null && pick !== 'new' && pick.playerId === p.id
          return (
            <RadioRow
              key={p.id}
              name={p.name}
              subtitle={
                taken
                  ? 'Đã Liên kết người khác'
                  : invited
                    ? 'Đang có Lời mời'
                    : membershipStatusText(membershipStatus(data.memberships, p.id, month))
              }
              linked={taken}
              pending={invited}
              disabled={taken || invited}
              selected={selected}
              onClick={() => setPick({ playerId: p.id })}
            />
          )
        })}
        {list.loader && <MoreLoader {...list.loader} />}
        {rows.length === 0 && q && <Empty>Không có ai tên như vậy.</Empty>}
        <button
          type="button"
          role="radio"
          aria-checked={pick === 'new'}
          className="option-row pick-row"
          onClick={() => setPick('new')}
        >
          <span className="option-icon" aria-hidden="true">
            <Icon name="plus" />
          </span>
          <span className="grow">
            <b>Thêm “{trimmedName || 'tên của bạn'}” vào Danh bạ</b>
            <small className="sub">Danh bạ chưa có bạn</small>
          </span>
          <span className="pick-box radio" aria-hidden="true">
            {pick === 'new' && <Icon name="check" />}
          </span>
        </button>
      </div>
      {pick === 'new' && (
        <TextField
          label="Tên của bạn trong Danh bạ"
          value={newName}
          onChange={setNewName}
          error={showErrors ? nameError : undefined}
          autoComplete="off"
          maxLength={80}
        />
      )}
    </Sheet>
  )
}

/** Một dòng chọn một trong nhiều (radio): avatar, tên, dòng phụ, ô chọn tròn ở bên phải. */
function RadioRow({
  name,
  subtitle,
  linked,
  pending,
  disabled,
  selected,
  onClick,
}: {
  name: string
  subtitle: string
  linked: boolean
  pending: boolean
  disabled: boolean
  selected: boolean
  onClick: () => void
}) {
  return (
    <button type="button" role="radio" aria-checked={selected} className="option-row pick-row" disabled={disabled} onClick={onClick}>
      <Initials name={name} linked={linked} pending={pending} />
      <span className="grow">
        <b>{name}</b>
        <small className="sub">{subtitle}</small>
      </span>
      <span className="pick-box radio" aria-hidden="true">
        {selected && <Icon name="check" />}
      </span>
    </button>
  )
}
