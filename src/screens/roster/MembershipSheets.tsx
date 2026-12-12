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
  type YearMonth,
} from '../../domain'
import { Button, ConfirmDelete, Icon, LinkButton, MonthField, SearchInput, Segmented, Sheet, usePresence, useToast, Initials, Empty } from '../../ui'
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
 * Chọn một hoặc nhiều Người chơi trong Danh bạ (hoặc gõ tên người mới) và bắt đầu Kỳ thành viên cho
 * họ từ cùng một tháng, mặc định tháng sau (user story 21). Giống sheet Thêm Khách ở form Buổi chơi:
 * người mới gõ tên chỉ được lưu vào Danh bạ khi bấm Thêm.
 */
export function AddMemberSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const present = usePresence(open)
  return present ? <AddMember open={open} onClose={onClose} /> : null
}

/** Một người đã chọn: có sẵn trong Danh bạ (`playerId`) hoặc người mới chỉ có tên. */
type MemberPick = { playerId: string } | { newName: string }

function AddMember({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useCurrentGroup()
  const month = useCurrentMonth()
  const writes = useRosterWrites()
  const toast = useToast()
  const [startMonth, setStartMonth] = useState(nextMonth(month))
  const [query, setQuery] = useState('')
  const [picks, setPicks] = useState<MemberPick[]>([])
  const q = query.trim().toLocaleLowerCase('vi')
  const newName = query.trim().replace(/\s+/g, ' ')

  const pickedIds = new Set(picks.flatMap((p) => ('playerId' in p ? [p.playerId] : [])))
  const newNames = picks.flatMap((p) => ('newName' in p ? [p.newName] : []))
  // Người chưa là và chưa sắp là Thành viên cố định.
  const candidates = data.players
    .filter((p) => {
      const kind = membershipStatus(data.memberships, p.id, month).kind
      return kind !== 'member' && kind !== 'upcoming'
    })
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  const canAddNew =
    q !== '' &&
    !playerNameTaken(data.players, query) &&
    !newNames.some((name) => name.toLocaleLowerCase('vi') === newName.toLocaleLowerCase('vi'))

  // Kiểm tra chồng lấn từng người đã chọn trong Danh bạ với tháng bắt đầu chung.
  const problems = data.players
    .filter((p) => pickedIds.has(p.id))
    .flatMap((player) => {
      const problem = membershipProblem(data.memberships, { playerId: player.id, startMonth, endMonth: null })
      return problem ? [`${player.name}: ${membershipProblemText(problem)}`] : []
    })

  function togglePlayer(playerId: string) {
    setPicks((current) =>
      current.some((p) => 'playerId' in p && p.playerId === playerId)
        ? current.filter((p) => !('playerId' in p && p.playerId === playerId))
        : [...current, { playerId }],
    )
  }

  function pickNew() {
    setPicks((current) => [...current, { newName }])
    setQuery('')
  }

  function confirm() {
    if (picks.length === 0 || problems.length > 0) return
    const names = picks.map((p) => {
      if ('newName' in p) {
        writes.startMembership(writes.createPlayer({ name: p.newName }), startMonth)
        return p.newName
      }
      writes.startMembership(p.playerId, startMonth)
      return data.players.find((player) => player.id === p.playerId)?.name ?? 'Người chơi'
    })
    toast(`${names.join(', ')} là Thành viên cố định từ ${monthInSentence(startMonth)}`)
    onClose()
  }

  return (
    <Sheet
      open={open}
      title="Thêm Thành viên cố định"
      onClose={onClose}
      footer={
        <Button variant="primary" full disabled={picks.length === 0 || problems.length > 0} onClick={confirm}>
          {picks.length === 0 ? 'Chọn người để thêm' : `Thêm ${picks.length} người`}
        </Button>
      }
    >
      <MonthField label="Bắt đầu Kỳ thành viên từ" value={startMonth} onChange={setStartMonth} min={month} />
      <p className="note">
        Thành viên cố định đóng Phí tháng từ <b>{monthInSentence(startMonth)}</b>. Trước đó vẫn chơi với tư cách Khách.
      </p>
      {problems.map((problem) => (
        <p key={problem} className="error-text" role="alert">
          {problem}
        </p>
      ))}
      <SearchInput label="Tên Người chơi" placeholder="Tìm trong Danh bạ hoặc gõ tên mới" value={query} onChange={setQuery} />
      <div role="list" aria-label="Người chơi có thể thêm" style={{ marginTop: 8 }}>
        {newNames.map((name) => (
          <div role="listitem" key={`new-${name}`}>
            <PickRow
              title={name}
              subtitle="Người mới, lưu vào Danh bạ khi thêm"
              selected
              onClick={() => setPicks((current) => current.filter((p) => !('newName' in p && p.newName === name)))}
            />
          </div>
        ))}
        {canAddNew && (
          <div role="listitem">
            <button type="button" className="option-row" onClick={pickNew}>
              <span className="grow">
                <b>Thêm “{newName}”</b>
                <small className="sub">Người mới, lưu vào Danh bạ</small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        )}
        {candidates.slice(0, 30).map((p) => (
          <div role="listitem" key={p.id}>
            <PickRow
              title={p.name}
              subtitle={membershipStatusText(membershipStatus(data.memberships, p.id, month))}
              selected={pickedIds.has(p.id)}
              onClick={() => togglePlayer(p.id)}
            />
          </div>
        ))}
        {candidates.length === 0 && !canAddNew && newNames.length === 0 && (
          <Empty>{q ? 'Không có ai tên như vậy.' : 'Mọi người trong Danh bạ đều đã là Thành viên cố định. Gõ tên để thêm người mới.'}</Empty>
        )}
      </div>
    </Sheet>
  )
}

/** Một dòng chọn được: bấm để chọn/bỏ chọn, ô đánh dấu ở bên phải (như sheet Thêm Khách). */
function PickRow({ title, subtitle, selected, onClick }: { title: string; subtitle: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className="option-row pick-row" aria-pressed={selected} onClick={onClick}>
      <Initials name={title} />
      <span className="grow">
        <b>{title}</b>
        <small className="sub">{subtitle}</small>
      </span>
      <span className="pick-box" aria-hidden="true">
        {selected && <Icon name="check" />}
      </span>
    </button>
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
        <ConfirmDeleteMembership
          open={confirmingDelete}
          name={name}
          membership={membership}
          onDeleted={onClose}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </>
  )
}

/**
 * Hỏi lại trước khi xoá hẳn một Kỳ thành viên (khi thêm hoặc ghi nhầm), dùng ở Sửa Kỳ thành viên và
 * menu `…` của Thành viên cố định trong Phí tháng. Muốn giữ lịch sử thì dùng Rời nhóm.
 */
export function ConfirmDeleteMembership({
  open,
  name,
  membership,
  onDeleted,
  onCancel,
}: {
  open: boolean
  name: string
  membership: Membership
  onDeleted: () => void
  onCancel: () => void
}) {
  const writes = useRosterWrites()
  const toast = useToast()
  return (
    <ConfirmDelete
      open={open}
      what={`Kỳ thành viên ${membershipRange(membership).toLowerCase()}`}
      consequence={`Chỉ xoá khi ghi nhầm. Muốn ${name} thôi là Thành viên cố định thì dùng Rời nhóm để giữ lịch sử. Phí tháng, Phần chia và Công nợ sẽ được tính lại.`}
      onConfirm={() => {
        writes.removeMembership(membership.id)
        toast('Đã xoá Kỳ thành viên')
        onDeleted()
      }}
      onCancel={onCancel}
    />
  )
}
