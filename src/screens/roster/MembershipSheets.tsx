// Các sheet về Kỳ thành viên: thêm Thành viên cố định, thao tác nhanh (Rời nhóm, Huỷ Rời nhóm,
// huỷ thêm), bắt đầu hoặc sửa một Kỳ thành viên. Mọi kiểm tra chồng lấn dùng `membershipProblem`.
import { useState } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import {
  membershipProblem,
  membershipStatus,
  nextMonth,
  playerNameTaken,
  type Membership,
  type MembershipCandidate,
  type Player,
  type YearMonth,
} from '../../domain'
import { Button, ConfirmDelete, Icon, LinkButton, MonthField, SearchInput, Segmented, Sheet, usePresence, useToast, Initials } from '../../ui'
import { membershipProblemText, membershipRange, membershipStatusText, monthInSentence } from './rosterText'
import { useRosterWrites } from './rosterWrites'

/** Tháng hiện tại theo giờ Việt Nam. */
function useCurrentMonth(): YearMonth {
  return useCurrentGroup().today.slice(0, 7)
}

// ---------------------------------------------------------------------------------------------
// Thêm Thành viên cố định (từ Danh bạ hoặc người mới)
// ---------------------------------------------------------------------------------------------

/**
 * Chọn một Người chơi trong Danh bạ (hoặc gõ tên người mới) và bắt đầu Kỳ thành viên từ một tháng,
 * mặc định tháng sau (user story 21).
 */
export function AddMemberSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const present = usePresence(open)
  return present ? <AddMember open={open} onClose={onClose} /> : null
}

function AddMember({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useCurrentGroup()
  const month = useCurrentMonth()
  const writes = useRosterWrites()
  const toast = useToast()
  const [startMonth, setStartMonth] = useState(nextMonth(month))
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const q = query.trim().toLocaleLowerCase('vi')

  // Người chưa là và chưa sắp là Thành viên cố định.
  const candidates = data.players
    .filter((p) => {
      const kind = membershipStatus(data.memberships, p.id, month).kind
      return kind !== 'member' && kind !== 'upcoming'
    })
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const canAddNew = q !== '' && !playerNameTaken(data.players, query)

  function done(name: string) {
    toast(`${name} là Thành viên cố định từ ${monthInSentence(startMonth)}`)
    onClose()
  }

  function pick(player: Player) {
    const problem = membershipProblem(data.memberships, { playerId: player.id, startMonth, endMonth: null })
    if (problem) {
      setError(`${player.name}: ${membershipProblemText(problem)}`)
      return
    }
    writes.startMembership(player.id, startMonth)
    done(player.name)
  }

  function addNew() {
    const name = query.trim().replace(/\s+/g, ' ')
    const playerId = writes.createPlayer({ name })
    writes.startMembership(playerId, startMonth)
    done(name)
  }

  return (
    <Sheet open={open} title="Thêm Thành viên cố định" onClose={onClose}>
      <MonthField label="Bắt đầu Kỳ thành viên từ" value={startMonth} onChange={(m) => {
          setStartMonth(m)
          setError(null)
        }} />
      <p className="note">
        Thành viên cố định đóng Phí tháng từ <b>{monthInSentence(startMonth)}</b>. Trước đó vẫn chơi với tư cách Khách.
      </p>
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
      <SearchInput label="Tên Người chơi" placeholder="Tìm trong Danh bạ hoặc gõ tên mới" value={query} onChange={setQuery} />
      <div role="list" aria-label="Người chơi có thể thêm" style={{ marginTop: 8 }}>
        {candidates.slice(0, 30).map((p) => (
          <div role="listitem" key={p.id}>
            <button type="button" className="option-row" onClick={() => pick(p)}>
              <Initials name={p.name} />
              <span className="grow">
                <b>{p.name}</b>
                <small className="sub">{membershipStatusText(membershipStatus(data.memberships, p.id, month))}</small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        ))}
        {canAddNew && (
          <div role="listitem">
            <button type="button" className="option-row" onClick={addNew}>
              <span className="grow">
                <b>Thêm “{query.trim()}”</b>
                <small className="sub">Người mới, lưu vào Danh bạ</small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        )}
        {candidates.length === 0 && !canAddNew && (
          <p className="empty">{q ? 'Không có ai tên như vậy.' : 'Mọi người trong Danh bạ đều đã là Thành viên cố định. Gõ tên để thêm người mới.'}</p>
        )}
      </div>
    </Sheet>
  )
}

// ---------------------------------------------------------------------------------------------
// Thao tác nhanh với Thành viên cố định (theo prototype: Rời nhóm / Huỷ Rời nhóm / huỷ thêm)
// ---------------------------------------------------------------------------------------------

/**
 * Thao tác với Kỳ thành viên đang mở hoặc sắp tới của `playerId`:
 * - Kỳ thành viên sắp tới: huỷ thêm Thành viên cố định (xoá Kỳ thành viên chưa bắt đầu);
 * - đã hẹn Rời nhóm: Huỷ Rời nhóm;
 * - đang là Thành viên cố định: Rời nhóm từ cuối một tháng (user story 22).
 */
export function MembershipActionsSheet({ playerId, onClose }: { playerId: string | null; onClose: () => void }) {
  const present = usePresence(playerId !== null)
  // Giữ người đang xem trong lúc sheet trượt xuống.
  const [shown, setShown] = useState(playerId)
  if (playerId !== null && playerId !== shown) setShown(playerId)
  return present && shown ? <MembershipActions open={playerId !== null} playerId={shown} onClose={onClose} /> : null
}

function MembershipActions({ open, playerId, onClose }: { open: boolean; playerId: string; onClose: () => void }) {
  const { data } = useCurrentGroup()
  const month = useCurrentMonth()
  const status = membershipStatus(data.memberships, playerId, month)
  const name = data.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'

  if (status.kind === 'upcoming') return <CancelUpcoming open={open} name={name} membership={status.membership} onClose={onClose} />
  if (status.kind === 'member' && status.membership.endMonth !== null)
    return <CancelLeave open={open} name={name} membership={status.membership} onClose={onClose} />
  if (status.kind === 'member') return <Leave open={open} name={name} membership={status.membership} month={month} onClose={onClose} />
  // Không còn Kỳ thành viên đang mở (vừa bị đổi ở nơi khác).
  return (
    <Sheet open={open} title={name} onClose={onClose}>
      <p>{membershipStatusText(status)}.</p>
    </Sheet>
  )
}

interface ActionProps {
  open: boolean
  name: string
  membership: Membership
  onClose: () => void
}

function CancelUpcoming({ open, name, membership, onClose }: ActionProps) {
  const writes = useRosterWrites()
  const toast = useToast()
  return (
    <Sheet
      open={open}
      title={name}
      onClose={onClose}
      footer={
        <Button
          variant="danger"
          full
          onClick={() => {
            writes.removeMembership(membership.id)
            toast(`Đã huỷ thêm ${name}`)
            onClose()
          }}
        >
          Huỷ thêm Thành viên cố định
        </Button>
      }
    >
      <p>
        {name} sẽ là Thành viên cố định từ {monthInSentence(membership.startMonth)}. Huỷ thì {name} vẫn ở trong Danh bạ và
        chơi với tư cách Khách.
      </p>
    </Sheet>
  )
}

function CancelLeave({ open, name, membership, onClose }: ActionProps) {
  const { data } = useCurrentGroup()
  const writes = useRosterWrites()
  const toast = useToast()
  const problem = membershipProblem(data.memberships, { ...membership, endMonth: null })
  return (
    <Sheet
      open={open}
      title={name}
      onClose={onClose}
      footer={
        <Button
          full
          disabled={problem !== null}
          onClick={() => {
            writes.updateMembership(membership.id, { endMonth: null })
            toast(`${name} tiếp tục là Thành viên cố định`)
            onClose()
          }}
        >
          Huỷ Rời nhóm
        </Button>
      }
    >
      <p>
        {name} sẽ Rời nhóm sau {monthInSentence(membership.endMonth!)}.
      </p>
      {problem && <p className="error-text">Không huỷ được: {membershipProblemText(problem)}</p>}
    </Sheet>
  )
}

function Leave({ open, name, membership, month, onClose }: ActionProps & { month: YearMonth }) {
  const { data } = useCurrentGroup()
  const writes = useRosterWrites()
  const toast = useToast()
  const [endMonth, setEndMonth] = useState(month < membership.startMonth ? membership.startMonth : month)
  const problem = membershipProblem(data.memberships, { ...membership, endMonth })
  return (
    <Sheet
      open={open}
      title={name}
      onClose={onClose}
      footer={
        <Button
          variant="danger"
          full
          disabled={problem !== null}
          onClick={() => {
            writes.updateMembership(membership.id, { endMonth })
            toast(`${name} Rời nhóm sau ${monthInSentence(endMonth)}`)
            onClose()
          }}
        >
          Cho Rời nhóm
        </Button>
      }
    >
      <p className="note">
        Thành viên cố định Rời nhóm vẫn đóng Phí tháng đến hết tháng cuối cùng. Từ tháng sau, {name} chơi với tư cách
        Khách; lịch sử được giữ nguyên.
      </p>
      <MonthField
        label="Tháng cuối cùng đóng Phí tháng"
        value={endMonth}
        onChange={setEndMonth}
        min={membership.startMonth}
        error={problem ? membershipProblemText(problem) : undefined}
      />
    </Sheet>
  )
}

// ---------------------------------------------------------------------------------------------
// Bắt đầu hoặc sửa một Kỳ thành viên (chi tiết Người chơi)
// ---------------------------------------------------------------------------------------------

export interface MembershipFormSheetProps {
  open: boolean
  playerId: string
  /** Sửa Kỳ thành viên này; bỏ trống là bắt đầu Kỳ thành viên mới. */
  membership?: Membership
  onClose: () => void
}

/**
 * Bắt đầu Kỳ thành viên mới (kể cả sau khi đã Rời nhóm — user story 23) hoặc sửa tháng của một Kỳ
 * thành viên. Chặn chồng lấn với các Kỳ thành viên khác của cùng người (user story 24).
 */
export function MembershipFormSheet(props: MembershipFormSheetProps) {
  const present = usePresence(props.open)
  return present ? <MembershipForm {...props} /> : null
}

type EndChoice = 'open' | 'ends'

function MembershipForm({ open, playerId, membership, onClose }: MembershipFormSheetProps) {
  const { data } = useCurrentGroup()
  const month = useCurrentMonth()
  const writes = useRosterWrites()
  const toast = useToast()
  const [startMonth, setStartMonth] = useState(membership?.startMonth ?? nextMonth(month))
  const [endChoice, setEndChoice] = useState<EndChoice>(membership?.endMonth ? 'ends' : 'open')
  const [endMonth, setEndMonth] = useState(membership?.endMonth ?? (month < startMonth ? startMonth : month))
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const name = data.players.find((p) => p.id === playerId)?.name ?? 'Người chơi'

  const candidate: MembershipCandidate = {
    id: membership?.id,
    playerId,
    startMonth,
    endMonth: endChoice === 'ends' ? endMonth : null,
  }
  const problem = membershipProblem(data.memberships, candidate)

  function save() {
    if (problem) return
    if (membership) {
      writes.updateMembership(membership.id, { startMonth: candidate.startMonth, endMonth: candidate.endMonth })
      toast('Đã lưu Kỳ thành viên')
    } else {
      writes.startMembership(playerId, candidate.startMonth, candidate.endMonth)
      toast(`${name} là Thành viên cố định từ ${monthInSentence(startMonth)}`)
    }
    onClose()
  }

  return (
    <>
      <Sheet
        open={open && !confirmingDelete}
        title={membership ? 'Sửa Kỳ thành viên' : 'Bắt đầu Kỳ thành viên'}
        onClose={onClose}
        footer={
          <>
            <Button variant="cancel" onClick={onClose}>
              Huỷ
            </Button>
            <Button variant="primary" disabled={problem !== null} onClick={save}>
              {membership ? 'Lưu' : 'Bắt đầu'}
            </Button>
          </>
        }
      >
        <p className="note">
          {name} là Thành viên cố định từ đầu tháng bắt đầu và đóng Phí tháng đến hết tháng cuối cùng.
        </p>
        <MonthField label="Tháng bắt đầu" value={startMonth} onChange={setStartMonth} />
        <Segmented<EndChoice>
          label="Rời nhóm"
          options={[
            { value: 'open', label: 'Chưa Rời nhóm' },
            { value: 'ends', label: 'Rời nhóm sau tháng' },
          ]}
          value={endChoice}
          onChange={setEndChoice}
        />
        {endChoice === 'ends' && (
          <MonthField label="Tháng cuối cùng đóng Phí tháng" value={endMonth} onChange={setEndMonth} min={startMonth} />
        )}
        {problem && (
          <p className="error-text" role="alert">
            {membershipProblemText(problem)}
          </p>
        )}
        {membership && (
          <LinkButton className="danger" onClick={() => setConfirmingDelete(true)} style={{ marginTop: 12 }}>
            Xoá Kỳ thành viên
          </LinkButton>
        )}
      </Sheet>
      {membership && (
        <ConfirmDelete
          open={confirmingDelete}
          what={`Kỳ thành viên ${membershipRange(membership).toLowerCase()}`}
          consequence={`Chỉ xoá khi ghi nhầm. Muốn ${name} thôi là Thành viên cố định thì dùng Rời nhóm để giữ lịch sử. Phí tháng, Phần chia và Công nợ sẽ được tính lại.`}
          onConfirm={() => {
            writes.removeMembership(membership.id)
            toast('Đã xoá Kỳ thành viên')
            onClose()
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </>
  )
}
