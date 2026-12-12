import { useState, type FormEvent } from 'react'
import { useLocation, useSearch } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import {
  effectiveMonthlyFee,
  membersInMonth,
  membershipStatus,
  nextMonth,
  previousMonth,
  type IsoDate,
  type MonthState,
  type Vnd,
  type YearMonth,
} from '../../domain'
import {
  Button,
  DateField,
  Dock,
  Icon,
  IconButton,
  ListRow,
  LinkButton,
  MoneyField,
  MonthField,
  OptionRow,
  SectionTitle,
  Sheet,
  Tag,
  Toggle,
  TopBar,
  formatDate,
  formatMonth,
  formatVnd,
  useToast,
  Initials,
  Empty,
} from '../../ui'
import { AddMemberSheet, ConfirmDeleteMembership, MembershipActionsSheet } from '../roster'
import { useMonthlyFeeWrites } from './monthlyFeeWrites'

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** `2026-12` → `Phí tháng 12/2026`. */
function feeName(month: YearMonth): string {
  return `Phí tháng ${formatMonth(month).replace('Tháng ', '')}`
}

/** `2026-12` → `tháng 12/2026`, dùng giữa câu. */
function monthInSentence(month: YearMonth): string {
  return formatMonth(month).toLowerCase()
}

/**
 * Tab Phí tháng (user story 29–35): chọn tháng (không trước tháng Mở sổ; được đi trước một tháng để
 * thu trước), mức Phí tháng của tháng đó, Thành viên cố định của tháng với trạng thái đã đóng / chưa đóng.
 */
export function MonthlyFeesTab() {
  const { group, data, ledger, today } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const writes = useMonthlyFeeWrites()
  const toast = useToast()
  const [addingMember, setAddingMember] = useState(false)
  const [sheetFor, setSheetFor] = useState<string | null>(null)
  const [actionsFor, setActionsFor] = useState<string | null>(null)
  /** Người đang được hỏi lại trước khi xoá Kỳ thành viên chứa tháng đang xem. */
  const [deletingFor, setDeletingFor] = useState<string | null>(null)

  const currentMonth = today.slice(0, 7)
  const openingMonth = data.opening.date.slice(0, 7)
  const lastMonth = [currentMonth, openingMonth, ledger.months.at(-1)?.month ?? currentMonth].sort().at(-1)!
  const maxMonth = nextMonth(lastMonth)
  const requested = new URLSearchParams(useSearch()).get('month')
  const wanted = requested && MONTH_PATTERN.test(requested) ? requested : currentMonth
  const month = wanted < openingMonth ? openingMonth : wanted > maxMonth ? maxMonth : wanted

  const state = monthState(month)
  const record = data.monthlyFees.find((f) => f.month === month)
  const nameOf = (playerId: string) => data.players.find((p) => p.id === playerId)?.name ?? 'Người chơi đã xoá'
  const warnings = ledger.fund.warnings.filter((w) => w.month === month)
  const withoutFee = new Set(warnings.filter((w) => w.kind === 'monthlyFeePaidWithoutFee').map((w) => w.playerId))
  const paidByNonMembers = warnings.filter((w) => w.kind === 'monthlyFeePaidByNonMember').map((w) => w.playerId)

  const paidCount = state.members.filter((m) => m.paidOn !== null).length
  const collected = ledger.fund.entries
    .filter((e) => e.kind === 'monthlyFee' && e.month === month)
    .reduce((sum, e) => sum + e.amount, 0)
  const owed = ledger.debts
    .flatMap((d) => d.items)
    .filter((item) => item.kind === 'monthlyFee' && item.month === month)
    .reduce((sum, item) => sum + item.amount, 0)

  const upcoming =
    month >= currentMonth
      ? data.players
          .map((player) => ({ player, status: membershipStatus(data.memberships, player.id, month) }))
          .filter(({ status }) => status.kind === 'upcoming')
      : []

  /** Phí tháng của `month` lấy từ sổ; tháng sau cùng (chưa có bản ghi) dùng các hàm thuần của domain. */
  function monthState(month: YearMonth): MonthState {
    return (
      ledger.months.find((m) => m.month === month) ?? {
        month,
        fee: effectiveMonthlyFee(data.monthlyFees, month),
        members: membersInMonth(data, month).map((playerId) => ({ playerId, paidOn: null })),
      }
    )
  }

  function setPaid(playerId: string, paid: boolean) {
    if (paid) {
      writes.markPaid(month, playerId, today)
      toast(`${nameOf(playerId)} đã đóng ${feeName(month)}`)
    } else {
      writes.unmarkPaid(month, playerId)
      toast(`Đã bỏ đánh dấu ${nameOf(playerId)} đóng ${feeName(month)}`)
    }
  }

  const sheetMember = sheetFor ? state.members.find((m) => m.playerId === sheetFor) : undefined
  /** Kỳ thành viên chứa tháng đang xem của một người, để xoá khi thêm nhầm. */
  const membershipInMonth = (playerId: string) => {
    const status = membershipStatus(data.memberships, playerId, month)
    return status.kind === 'member' ? status.membership : undefined
  }
  const deletingMembership = deletingFor ? membershipInMonth(deletingFor) : undefined

  return (
    <>
      <TopBar title="Phí tháng" />
      <div className="pad">
        <MonthField
          label="Tháng"
          value={month}
          min={openingMonth}
          max={maxMonth}
          onChange={(m) => navigate(paths.monthlyFees(group.id, m), { replace: true })}
        />

        {canWrite ? (
          <FeeAmount
            key={`${month}:${state.fee}:${record?.amount ?? ''}`}
            month={month}
            fee={state.fee}
            ownAmount={record?.amount ?? null}
            previousFee={month > openingMonth ? effectiveMonthlyFee(data.monthlyFees, previousMonth(month)) : null}
            hasPaid={paidCount > 0}
          />
        ) : (
          <ListRow
            title="Mức Phí tháng này"
            trailing={<span className="amount" data-testid="monthly-fee-amount">{state.fee === null ? 'Chưa có mức' : formatVnd(state.fee)}</span>}
          />
        )}

        <SectionTitle>
          Thành viên cố định · {formatMonth(month)} ({state.members.length})
        </SectionTitle>
        {state.members.length > 0 && (
          <p className="note" data-testid="monthly-fee-summary">
            {paidCount}/{state.members.length} người đã đóng · đã thu {formatVnd(collected)}
            {owed > 0 && ` · còn nợ ${formatVnd(owed)}`}
          </p>
        )}
        <div role="list" aria-label="Thành viên cố định trong tháng">
          {state.members.map(({ playerId, paidOn }) => (
            <div role="listitem" key={playerId} aria-label={nameOf(playerId)} className="list-row row-link">
              <Initials name={nameOf(playerId)} />
              <button type="button" className="row-button" onClick={() => navigate(paths.player(group.id, playerId))}>
                <b>{nameOf(playerId)}</b> <Tag tone="member">Cố định</Tag>
                <small>{memberSubtitle(paidOn, leaveAfter(playerId), withoutFee.has(playerId))}</small>
              </button>
              {canWrite ? (
                <>
                  <IconButton icon="more" label={`Thao tác với ${nameOf(playerId)}`} onClick={() => setSheetFor(playerId)} />
                  <Toggle
                    label={`${nameOf(playerId)}: đã đóng`}
                    pressed={paidOn !== null}
                    disabled={paidOn === null && state.fee === null}
                    onChange={(paid) => setPaid(playerId, paid)}
                  />
                </>
              ) : (
                <Tag tone={paidOn !== null ? 'good' : 'warn'}>{paidOn !== null ? 'Đã đóng' : 'Chưa đóng'}</Tag>
              )}
            </div>
          ))}
        </div>
        {state.members.length === 0 && <Empty>Tháng này chưa có Thành viên cố định.</Empty>}
        {canWrite && state.fee === null && state.members.length > 0 && (
          <p className="note">Đặt mức Phí tháng trước khi đánh dấu đã đóng.</p>
        )}

        {upcoming.length > 0 && (
          <div role="list" aria-label="Sắp vào">
            {upcoming.map(({ player, status }) => (
              <div role="listitem" key={player.id} aria-label={player.name} className="list-row row-link">
                <Initials name={player.name} />
                <button type="button" className="row-button" onClick={() => navigate(paths.player(group.id, player.id))}>
                  <b>{player.name}</b> <Tag tone="neutral">Sắp vào</Tag>
                  {status.kind === 'upcoming' && (
                    <small>Bắt đầu đóng Phí tháng từ {monthInSentence(status.membership.startMonth)}</small>
                  )}
                </button>
                {canWrite && <IconButton icon="more" label={`Thao tác với ${player.name}`} onClick={() => setActionsFor(player.id)} />}
              </div>
            ))}
          </div>
        )}

        {paidByNonMembers.length > 0 && (
          <>
            <SectionTitle>Không phải Thành viên cố định tháng này</SectionTitle>
            <p className="warning" role="status">
              <Icon name="alert" />
              <span>
                Những người này được đánh dấu đã đóng {feeName(month)} nhưng không phải Thành viên cố định của tháng này
                (có thể Kỳ thành viên đã được sửa sau khi thu).{' '}
                {state.fee === null
                  ? 'Tháng chưa có mức nên khoản này chưa tính vào Quỹ.'
                  : 'Khoản đã đóng vẫn được tính vào Quỹ.'}{' '}
                {canWrite && 'Bỏ đánh dấu nếu ghi nhầm.'}
              </span>
            </p>
            <div role="list" aria-label="Đã đóng nhưng không phải Thành viên cố định">
              {paidByNonMembers.map((playerId) => (
                <div role="listitem" key={playerId} aria-label={nameOf(playerId)} className="list-row row-link">
                  <Initials name={nameOf(playerId)} />
                  <button type="button" className="row-button" onClick={() => navigate(paths.player(group.id, playerId))}>
                    <b>{nameOf(playerId)}</b>
                    {record?.paidOn[playerId] && <small>Đóng ngày {formatDate(record.paidOn[playerId])}</small>}
                  </button>
                  {canWrite && (
                    <Button size="sm" variant="cancel" onClick={() => setPaid(playerId, false)}>
                      Bỏ đánh dấu
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {canWrite && (
        <Dock aboveTabs>
          <Button full variant="primary" icon="plus" onClick={() => setAddingMember(true)}>
            Thêm Thành viên cố định
          </Button>
        </Dock>
      )}

      {sheetMember && (
        <PaymentSheet
          key={`${sheetMember.playerId}:${sheetMember.paidOn}`}
          month={month}
          name={nameOf(sheetMember.playerId)}
          paidOn={sheetMember.paidOn}
          today={today}
          canMark={state.fee !== null}
          hasMembershipActions={hasMembershipActions(sheetMember.playerId)}
          onSave={(date) => {
            writes.markPaid(month, sheetMember.playerId, date)
            toast(`${nameOf(sheetMember.playerId)} đóng ${feeName(month)} ngày ${formatDate(date)}`)
            setSheetFor(null)
          }}
          onUnmark={() => {
            setPaid(sheetMember.playerId, false)
            setSheetFor(null)
          }}
          onOpenPlayer={() => navigate(paths.player(group.id, sheetMember.playerId))}
          onMembershipActions={() => {
            setActionsFor(sheetMember.playerId)
            setSheetFor(null)
          }}
          onDeleteMembership={
            membershipInMonth(sheetMember.playerId)
              ? () => {
                  setDeletingFor(sheetMember.playerId)
                  setSheetFor(null)
                }
              : undefined
          }
          onClose={() => setSheetFor(null)}
        />
      )}
      {deletingFor && deletingMembership && (
        <ConfirmDeleteMembership
          open
          name={nameOf(deletingFor)}
          membership={deletingMembership}
          onDeleted={() => setDeletingFor(null)}
          onCancel={() => {
            setSheetFor(deletingFor)
            setDeletingFor(null)
          }}
        />
      )}
      <AddMemberSheet open={addingMember} onClose={() => setAddingMember(false)} />
      <MembershipActionsSheet playerId={actionsFor} onClose={() => setActionsFor(null)} />
    </>
  )

  /** Tháng cuối cùng của Kỳ thành viên chứa `month`, nếu người này Rời nhóm sau đúng tháng này hoặc sau đó. */
  function leaveAfter(playerId: string): YearMonth | null {
    const status = membershipStatus(data.memberships, playerId, month)
    return status.kind === 'member' ? status.membership.endMonth : null
  }

  /** Có Kỳ thành viên đang mở hoặc sắp tới (Rời nhóm, Huỷ Rời nhóm, huỷ thêm) tính theo tháng hiện tại. */
  function hasMembershipActions(playerId: string): boolean {
    const kind = membershipStatus(data.memberships, playerId, currentMonth).kind
    return kind === 'member' || kind === 'upcoming'
  }
}

function memberSubtitle(paidOn: IsoDate | null, leaveAfter: YearMonth | null, withoutFee: boolean): string {
  const parts = [paidOn ? `Đóng ngày ${formatDate(paidOn)}` : 'Chưa đóng']
  if (withoutFee) parts.push('chưa có mức nên chưa tính vào Quỹ')
  if (leaveAfter) parts.push(`Rời nhóm sau ${monthInSentence(leaveAfter)}`)
  return parts.join(' · ')
}

/**
 * Mức Phí tháng của một tháng (user story 29, 35): hiện rõ mức đang lấy theo tháng trước hay đặt
 * riêng, hoặc chưa có mức nào (khi đó chưa sinh Công nợ).
 */
function FeeAmount({
  month,
  fee,
  ownAmount,
  previousFee,
  hasPaid,
}: {
  month: YearMonth
  /** Mức hiệu lực. */
  fee: Vnd | null
  /** Mức đặt riêng cho tháng này. */
  ownAmount: Vnd | null
  /** Mức hiệu lực của tháng trước. */
  previousFee: Vnd | null
  hasPaid: boolean
}) {
  const writes = useMonthlyFeeWrites()
  const toast = useToast()
  const [draft, setDraft] = useState<Vnd | null>(fee)
  const dirty = draft !== null && draft !== fee

  function save(event: FormEvent) {
    event.preventDefault()
    if (draft === null) return
    writes.setAmount(month, draft)
    toast(`Đã đặt ${feeName(month)}: ${formatVnd(draft)}`)
  }

  const hint =
    fee === null
      ? undefined
      : ownAmount === null
        ? 'Mặc định theo mức của tháng trước. Sửa để đặt mức riêng cho tháng này.'
        : 'Mức đặt riêng cho tháng này. Các tháng sau chưa đặt mức riêng sẽ theo mức này.'

  return (
    <form onSubmit={save} aria-label="Mức Phí tháng">
      <MoneyField label="Mức Phí tháng này" value={draft} onChange={setDraft} hint={hint} />
      {fee === null && (
        <p className="warning" role="status">
          <Icon name="alert" />
          <span>
            {formatMonth(month)} chưa có mức Phí tháng nên chưa ai nợ Phí tháng. Đặt mức để bắt đầu
            thu.
          </span>
        </p>
      )}
      {dirty && (
        <>
          {hasPaid && <p className="note">Công nợ và Số dư sẽ tự tính lại theo mức mới.</p>}
          <Button type="submit" variant="primary" full>
            Lưu mức Phí tháng
          </Button>
        </>
      )}
      {!dirty && ownAmount !== null && previousFee !== null && previousFee !== ownAmount && (
        <LinkButton
          onClick={() => {
            writes.setAmount(month, null)
            toast(`${feeName(month)} theo mức tháng trước: ${formatVnd(previousFee)}`)
          }}
        >
          Dùng mức tháng trước ({formatVnd(previousFee)})
        </LinkButton>
      )}
    </form>
  )
}

/** Sheet của một Thành viên cố định trong tháng: ngày đóng (mặc định hôm nay, sửa được), bỏ đánh dấu, Kỳ thành viên. */
function PaymentSheet({
  month,
  name,
  paidOn,
  today,
  canMark,
  hasMembershipActions,
  onSave,
  onUnmark,
  onOpenPlayer,
  onMembershipActions,
  onDeleteMembership,
  onClose,
}: {
  month: YearMonth
  name: string
  paidOn: IsoDate | null
  today: IsoDate
  canMark: boolean
  hasMembershipActions: boolean
  onSave: (date: IsoDate) => void
  onUnmark: () => void
  onOpenPlayer: () => void
  onMembershipActions: () => void
  /** Xoá Kỳ thành viên chứa tháng này (khi thêm nhầm); không có thì ẩn. */
  onDeleteMembership?: () => void
  onClose: () => void
}) {
  const [date, setDate] = useState<IsoDate>(paidOn ?? today)
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date)
  return (
    <Sheet open title={`${name} · ${feeName(month)}`} onClose={onClose}>
      <p className="note">{paidOn ? `Đã đóng ngày ${formatDate(paidOn)}.` : 'Chưa đóng.'}</p>
      {(paidOn !== null || canMark) && (
        <>
          <DateField label="Ngày đóng" value={date} onChange={setDate} error={valid ? undefined : 'Chọn ngày đóng.'} />
          <Button variant="primary" full disabled={!valid || date === paidOn} onClick={() => onSave(date)}>
            {paidOn ? 'Lưu ngày đóng' : 'Đánh dấu đã đóng'}
          </Button>
        </>
      )}
      {!canMark && paidOn === null && <p className="note">Đặt mức Phí tháng trước khi đánh dấu đã đóng.</p>}
      <div style={{ marginTop: 16 }}>
        {paidOn && <OptionRow icon="close" title="Bỏ đánh dấu đã đóng" danger trailing={null} onClick={onUnmark} />}
        <OptionRow icon="users" title="Xem chi tiết Người chơi" onClick={onOpenPlayer} />
        {hasMembershipActions && <OptionRow icon="edit" title="Kỳ thành viên (Rời nhóm…)" onClick={onMembershipActions} />}
        {onDeleteMembership && (
          <OptionRow
            icon="trash"
            title="Xoá Kỳ thành viên"
            danger
            trailing={null}
            onClick={onDeleteMembership}
          />
        )}
      </div>
    </Sheet>
  )
}
