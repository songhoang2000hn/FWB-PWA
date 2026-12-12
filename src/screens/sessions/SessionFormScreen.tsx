import { useMemo, useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import {
  defaultCourtFee,
  defaultParticipants,
  defaultPlayTime,
  isMember,
  playTimeProblem,
  type GroupData,
  type IsoDate,
  type ParticipantStatus,
  type PlayTime,
  type Session,
  type ShareLine,
  type Vnd,
} from '../../domain'
import {
  Button,
  ConfirmSheet,
  DateField,
  Dock,
  Icon,
  IconButton,
  LinkButton,
  MoneyField,
  MoneyInput,
  NumberStepperField,
  PlayTimeField,
  Screen,
  SectionTitle,
  Segmented,
  Tag,
  Toggle,
  TopBar,
  formatDayMonth,
  formatNumber,
  formatVnd,
  useToast,
  useGoBack,
  Initials,
  Empty,
} from '../../ui'
import { participantStatusText } from '../roster'
import { AddParticipantSheet } from './AddParticipantSheet'
import { useSessionPreview } from './sessionPreview'
import { sessionWarningText } from './sessionText'
import { useSessionWrites, type SessionInput } from './sessionWrites'

/** Một khoản chi đang nhập (Chi phí chung hoặc Chi phí riêng); số tiền có thể còn trống. */
interface CostDraft {
  id: string
  description: string
  amount: Vnd | null
}

interface ParticipantDraft {
  playerId: string
  status: ParticipantStatus
  personalCosts: CostDraft[]
  paid: boolean
}

interface SessionDraft {
  date: IsoDate
  playTime: PlayTime
  courtFee: Vnd | null
  /** Có nhập số quả cầu đã dùng ngay (Chốt cầu) hay để sau (Chưa chốt cầu). */
  recordShuttles: boolean
  shuttlesUsed: number
  sharedCosts: CostDraft[]
  participants: ParticipantDraft[]
}

const STATUSES: ParticipantStatus[] = ['present', 'absentCounted', 'absentNotCounted']

function newCostId(): string {
  return crypto.randomUUID()
}

function newDraft(data: GroupData, date: IsoDate): SessionDraft {
  return {
    date,
    playTime: defaultPlayTime(data.sessions, date),
    courtFee: defaultCourtFee(data.sessions, date),
    recordShuttles: false,
    shuttlesUsed: 0,
    sharedCosts: [],
    participants: defaultParticipants(data, date),
  }
}

function draftOf(session: Session): SessionDraft {
  return {
    date: session.date,
    playTime: session.playTime,
    courtFee: session.courtFee,
    recordShuttles: session.shuttlesUsed !== null,
    shuttlesUsed: session.shuttlesUsed ?? 0,
    sharedCosts: session.sharedCosts.map((c) => ({ ...c })),
    participants: session.participants.map((p) => ({ ...p, personalCosts: p.personalCosts.map((c) => ({ ...c })) })),
  }
}

function playTimeError(playTime: PlayTime): string | undefined {
  switch (playTimeProblem(playTime)) {
    case 'endNotAfterStart':
      return 'Giờ kết thúc phải sau giờ bắt đầu.'
    case 'invalidTime':
      return 'Chọn giờ bắt đầu và giờ kết thúc (phút cách nhau 15).'
    default:
      return undefined
  }
}

/** Khoản chi trống hoàn toàn thì bỏ qua; khoản nhập dở thì không lưu được. */
function isBlank(cost: CostDraft): boolean {
  return !cost.description.trim() && !cost.amount
}

function isIncomplete(cost: CostDraft): boolean {
  return !isBlank(cost) && (!cost.description.trim() || !cost.amount)
}

function cleanCosts(costs: CostDraft[]) {
  return costs
    .filter((c) => !isBlank(c))
    .map((c) => ({ id: c.id, description: c.description.trim().replace(/\s+/g, ' '), amount: c.amount ?? 0 }))
}

function toInput(draft: SessionDraft): SessionInput {
  return {
    date: draft.date,
    playTime: draft.playTime,
    courtFee: draft.courtFee ?? 0,
    shuttlesUsed: draft.recordShuttles ? draft.shuttlesUsed : null,
    sharedCosts: cleanCosts(draft.sharedCosts),
    participants: draft.participants.map((p) => ({ ...p, personalCosts: cleanCosts(p.personalCosts) })),
  }
}

/** Tạo Buổi chơi (`/sessions/new`) hoặc sửa Buổi chơi (`/sessions/:sessionId/edit`). */
export function SessionFormScreen() {
  const { sessionId } = useParams<{ sessionId?: string }>()
  const { group, data } = useCurrentGroup()
  if (sessionId === undefined) return <SessionForm key="new" />
  const session = data.sessions.find((s) => s.id === sessionId)
  if (!session) {
    return (
      <Screen>
        <TopBar title="Sửa Buổi chơi" backTo={paths.sessions(group.id)} />
        <Empty>Không tìm thấy Buổi chơi này. Có thể đã bị xoá.</Empty>
      </Screen>
    )
  }
  return <SessionForm key={session.id} session={session} />
}

function SessionForm({ session }: { session?: Session }) {
  const { group, data, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const goBack = useGoBack()
  const writes = useSessionWrites()
  const toast = useToast()
  const [initial] = useState(() => (session ? draftOf(session) : newDraft(data, today)))
  const [draft, setDraft] = useState(initial)
  // Khi tạo mới: đổi ngày thì Giờ chơi, Tiền sân và Người tham gia mặc định theo ngày mới, nếu chưa tự sửa.
  const [touched, setTouched] = useState({ playTime: !!session, courtFee: !!session, participants: !!session })
  const [addingParticipant, setAddingParticipant] = useState(false)
  const [showErrors, setShowErrors] = useState(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)

  const back = session ? paths.session(group.id, session.id) : paths.sessions(group.id)
  const month = draft.date.slice(0, 7)
  const roleOf = (playerId: string) => (isMember(data.memberships, playerId, month) ? 'member' : 'guest')
  const nameOf = (playerId: string) => data.players.find((p) => p.id === playerId)?.name ?? '…'

  const [draftId] = useState(() => session?.id ?? `draft-${crypto.randomUUID()}`)
  const [draftCreatedAt] = useState(() => session?.createdAt ?? Date.now())
  const draftSession = useMemo<Session>(
    () => ({ id: draftId, createdAt: draftCreatedAt, ...toInput(draft) }),
    [draftId, draftCreatedAt, draft],
  )
  const { result, stockAfter } = useSessionPreview(draftSession)
  const shareOf = (playerId: string) => result.shares.find((s) => s.playerId === playerId)

  const errors = {
    date: !draft.date ? 'Chọn ngày Buổi chơi.' : undefined,
    playTime: playTimeError(draft.playTime),
    courtFee: draft.courtFee === null ? 'Nhập Tiền sân (0đ nếu không mất tiền sân).' : undefined,
    costs:
      draft.sharedCosts.some(isIncomplete) || draft.participants.some((p) => p.personalCosts.some(isIncomplete))
        ? 'Nhập đủ mô tả và số tiền cho mọi khoản chi (hoặc xoá khoản đó).'
        : undefined,
  }
  const hasErrors = Object.values(errors).some(Boolean)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  function update(patch: Partial<SessionDraft>) {
    setDraft((d) => ({ ...d, ...patch }))
  }

  function changeDate(date: IsoDate) {
    setDraft((d) => {
      const next = { ...d, date }
      if (session || !date) return next
      if (!touched.playTime) next.playTime = defaultPlayTime(data.sessions, date)
      if (!touched.courtFee) next.courtFee = defaultCourtFee(data.sessions, date)
      if (!touched.participants) next.participants = defaultParticipants(data, date)
      return next
    })
  }

  function updateParticipant(playerId: string, patch: Partial<ParticipantDraft>) {
    setTouched((t) => ({ ...t, participants: true }))
    setDraft((d) => ({
      ...d,
      participants: d.participants.map((p) => (p.playerId === playerId ? { ...p, ...patch } : p)),
    }))
  }

  function removeParticipant(playerId: string) {
    setTouched((t) => ({ ...t, participants: true }))
    setDraft((d) => ({ ...d, participants: d.participants.filter((p) => p.playerId !== playerId) }))
    toast(`Đã bỏ ${nameOf(playerId)} khỏi Buổi chơi`)
  }

  function addParticipants(playerIds: string[]) {
    setTouched((t) => ({ ...t, participants: true }))
    setDraft((d) => ({
      ...d,
      participants: [
        ...d.participants,
        ...playerIds.map((playerId): ParticipantDraft => ({ playerId, status: 'present', personalCosts: [], paid: false })),
      ],
    }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (hasErrors) {
      setShowErrors(true)
      return
    }
    const input = toInput(draft)
    if (session) {
      writes.updateSession(session.id, input)
      toast('Đã lưu Buổi chơi')
      goBack(back)
    } else {
      const id = writes.createSession(input)
      toast(`Đã lưu Buổi chơi ${formatDayMonth(input.date)}`)
      navigate(paths.session(group.id, id), { replace: true })
    }
  }

  const members = draft.participants.filter((p) => roleOf(p.playerId) === 'member')
  const guests = draft.participants.filter((p) => roleOf(p.playerId) === 'guest')

  return (
    <Screen withDock>
      <TopBar
        title={session ? `Sửa Buổi chơi ${formatDayMonth(session.date)}` : 'Thêm Buổi chơi'}
        onBack={() => (dirty ? setConfirmingDiscard(true) : goBack(back))}
      />
      <form id="session-form" className="pad" onSubmit={submit} noValidate>
        <DateField label="Ngày" value={draft.date} onChange={changeDate} error={showErrors ? errors.date : undefined} required />
        {/* Lỗi Giờ chơi hiện ngay khi chọn, không chờ bấm Lưu. */}
        <PlayTimeField
          label="Giờ chơi"
          value={draft.playTime}
          onChange={(playTime) => {
            setTouched((t) => ({ ...t, playTime: true }))
            update({ playTime })
          }}
          hint={session ? undefined : 'Mặc định theo Buổi chơi trước. Phút cách nhau 15.'}
          error={errors.playTime}
        />
        <MoneyField
          label="Tiền sân"
          value={draft.courtFee}
          onChange={(courtFee) => {
            setTouched((t) => ({ ...t, courtFee: true }))
            update({ courtFee })
          }}
          error={showErrors ? errors.courtFee : undefined}
        />

        <div className="card">
          <div className="list-row" style={{ padding: 0, border: 0 }}>
            <div className="grow">
              <b>Nhập số cầu đã dùng</b>
              <small>
                {draft.recordShuttles
                  ? `Kho cầu sau Buổi chơi này: ${formatNumber(stockAfter ?? 0)} quả`
                  : 'Để sau khi đánh xong (Chưa chốt cầu). Phần chia đang là tạm tính.'}
              </small>
            </div>
            <Toggle
              label="Nhập số cầu đã dùng"
              pressed={draft.recordShuttles}
              onChange={(recordShuttles) => update({ recordShuttles })}
            />
          </div>
          {draft.recordShuttles && (
            <NumberStepperField
              label="Số quả cầu đã dùng"
              unit="quả"
              value={draft.shuttlesUsed}
              onChange={(shuttlesUsed) => update({ shuttlesUsed })}
            />
          )}
        </div>

        <SectionTitle>Chi phí chung</SectionTitle>
        <CostRows
          kind="Chi phí chung"
          costs={draft.sharedCosts}
          placeholder="Ví dụ: Thuê thêm giờ"
          showErrors={showErrors}
          onChange={(sharedCosts) => update({ sharedCosts })}
        />
        <LinkButton onClick={() => update({ sharedCosts: [...draft.sharedCosts, { id: newCostId(), description: '', amount: null }] })}>
          + Chi phí chung
        </LinkButton>

        <SectionTitle>Người tham gia ({draft.participants.length})</SectionTitle>
        <div role="list" aria-label="Người tham gia">
          {[...members, ...guests].map((p) => (
            <ParticipantCard
              key={p.playerId}
              participant={p}
              name={nameOf(p.playerId)}
              role={roleOf(p.playerId)}
              share={shareOf(p.playerId)}
              unsettled={result.unsettled}
              showErrors={showErrors}
              onChange={(patch) => updateParticipant(p.playerId, patch)}
              onRemove={() => removeParticipant(p.playerId)}
            />
          ))}
        </div>
        {draft.participants.length === 0 && <Empty>Chưa có Người tham gia nào.</Empty>}
        <Button full variant="dashed" icon="plus" onClick={() => setAddingParticipant(true)}>
          Thêm Khách
        </Button>

        {result.warnings.map((w) => (
          <p key={w.kind} className="warning" role="status">
            <Icon name="alert" />
            <span>{sessionWarningText(w)}</span>
          </p>
        ))}
        {showErrors && errors.costs && (
          <p className="error-text" role="alert">
            {errors.costs}
          </p>
        )}
      </form>

      <Dock>
        <div className="dock-info">
          <span className="amount" data-testid="draft-share">
            {result.unsettled ? '~' : ''}
            {formatVnd(result.baseShare)}
          </span>{' '}
          <span className="note">/người</span>
          <small>
            {formatVnd(result.totalCost)} / {result.splitCount} người
            {result.unsettled ? ' · chưa gồm cầu' : ''}
          </small>
        </div>
        <Button type="submit" form="session-form" variant="primary">
          Lưu Buổi chơi
        </Button>
      </Dock>

      <AddParticipantSheet
        open={addingParticipant}
        month={month}
        excluded={draft.participants.map((p) => p.playerId)}
        onAdd={addParticipants}
        onClose={() => setAddingParticipant(false)}
      />
      <ConfirmSheet
        open={confirmingDiscard}
        title="Bỏ thay đổi?"
        message="Những gì vừa nhập cho Buổi chơi này sẽ không được lưu."
        confirmLabel="Bỏ thay đổi"
        onConfirm={() => goBack(back)}
        onCancel={() => setConfirmingDiscard(false)}
      />
    </Screen>
  )
}

function ParticipantCard({
  participant,
  name,
  role,
  share,
  unsettled,
  showErrors,
  onChange,
  onRemove,
}: {
  participant: ParticipantDraft
  name: string
  role: 'member' | 'guest'
  share: ShareLine | undefined
  unsettled: boolean
  showErrors: boolean
  onChange: (patch: Partial<ParticipantDraft>) => void
  onRemove: () => void
}) {
  const off = participant.status === 'absentNotCounted'
  const footer = participantFooter(role, share, unsettled)
  return (
    <div role="listitem" aria-label={name} className={off ? 'participant-card off' : 'participant-card'}>
      <div className="head">
        <Initials name={name} />
        {/* Nhãn Cố định/Khách đứng sát sau tên; thùng rác rồi nút thêm Chi phí riêng ở mép phải. */}
        <span className="name">
          <b>{name}</b>
          <Tag tone={role === 'member' ? 'member' : 'guest'}>{role === 'member' ? 'Cố định' : 'Khách'}</Tag>
        </span>
        <IconButton icon="trash" tone="danger" label={`Bỏ ${name} khỏi Buổi chơi`} onClick={onRemove} />
        <IconButton
          icon="plus"
          label={`Thêm Chi phí riêng cho ${name}`}
          onClick={() => onChange({ personalCosts: [...participant.personalCosts, { id: newCostId(), description: '', amount: null }] })}
        />
      </div>
      <Segmented
        label={`Trạng thái của ${name}`}
        value={participant.status}
        onChange={(status) => onChange({ status })}
        options={STATUSES.map((status) => ({ value: status, label: participantStatusText(status) }))}
      />
      <CostRows
        kind={`Chi phí riêng của ${name}`}
        costs={participant.personalCosts}
        placeholder="Ví dụ: Nước"
        showErrors={showErrors}
        onChange={(personalCosts) => onChange({ personalCosts })}
      />
      {footer && (
        <p className="note" style={{ marginBottom: 0 }}>
          {footer}
        </p>
      )}
    </div>
  )
}

function participantFooter(role: 'member' | 'guest', share: ShareLine | undefined, unsettled: boolean) {
  if (!share) return null
  const provisional = unsettled ? ' (tạm tính)' : ''
  if (!share.inSplitCount) {
    return share.personalCosts > 0 ? <>Không tính phần · tự trả Chi phí riêng <b>{formatVnd(share.personalCosts)}</b></> : 'Không tính phần'
  }
  if (role === 'member') {
    return share.personalCosts > 0 ? (
      <>
        Tự trả Chi phí riêng <b>{formatVnd(share.personalCosts)}</b>
      </>
    ) : null
  }
  return (
    <>
      Phải trả <b>{formatVnd(share.amountDue)}</b>
      {provisional}
    </>
  )
}

function CostRows({
  kind,
  costs,
  placeholder,
  showErrors,
  onChange,
}: {
  /** Tên loại khoản chi, dùng cho nhãn đọc màn hình. */
  kind: string
  costs: CostDraft[]
  placeholder: string
  showErrors: boolean
  onChange: (costs: CostDraft[]) => void
}) {
  const set = (id: string, patch: Partial<CostDraft>) => onChange(costs.map((c) => (c.id === id ? { ...c, ...patch } : c)))
  return costs.map((cost, i) => {
    const invalid = showErrors && isIncomplete(cost)
    return (
      <div className="cost-row" key={cost.id}>
        <input
          className="input"
          type="text"
          aria-label={`${kind} ${i + 1}: mô tả`}
          aria-invalid={invalid && !cost.description.trim() ? true : undefined}
          placeholder={placeholder}
          value={cost.description}
          maxLength={60}
          autoFocus={!cost.description && cost.amount === null}
          onChange={(event) => set(cost.id, { description: event.target.value })}
        />
        <MoneyInput
          ariaLabel={`${kind} ${i + 1}: số tiền`}
          invalid={invalid && !cost.amount}
          value={cost.amount}
          onChange={(amount) => set(cost.id, { amount })}
        />
        <IconButton icon="trash" tone="danger" label={`Xoá ${kind} ${i + 1}`} onClick={() => onChange(costs.filter((c) => c.id !== cost.id))} />
      </div>
    )
  })
}
