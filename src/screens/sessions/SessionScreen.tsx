import { useMemo, useState } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { shareMessage, type ParticipantStatus, type Session, type SessionResult, type ShareLine } from '../../domain'
import {
  Button,
  ConfirmDelete,
  Dock,
  Icon,
  IconButton,
  Initials,
  LinkButton,
  ListRow,
  NumberStepperField,
  OptionRow,
  Screen,
  Panel,
  Sheet,
  Tag,
  Toggle,
  TopBar,
  formatDayMonth,
  formatNumber,
  formatVnd,
  usePresence,
  useToast,
  useGoBack,
  Empty,
} from '../../ui'
import { FundQrFullscreen } from '../fundQr'
import { participantStatusText } from '../roster'
import { useSessionPreview } from './sessionPreview'
import { paidLabel, playTimeText, sessionTitle, sessionWarningText } from './sessionText'
import { useSessionWrites } from './sessionWrites'

/**
 * Chi tiết một Buổi chơi: Phần chia (tạm tính khi Chưa chốt cầu), Mẫu số chia, tổng chi phí, cảnh
 * báo; Chốt cầu, đánh dấu đã trả, sao chép văn bản gửi nhóm chat, mở QR Quỹ, sửa, xoá (user stories 44–57).
 */
export function SessionScreen() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { group, data, ledger } = useCurrentGroup()
  const session = data.sessions.find((s) => s.id === sessionId)
  const result = ledger.sessions[sessionId]

  if (!session || !result) {
    return (
      <Screen>
        <TopBar title="Buổi chơi" backTo={paths.sessions(group.id)} />
        <Empty>Không tìm thấy Buổi chơi này. Có thể đã bị xoá.</Empty>
      </Screen>
    )
  }
  return <SessionDetail key={session.id} session={session} result={result} />
}

function SessionDetail({ session, result }: { session: Session; result: SessionResult }) {
  const { group, data } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const goBack = useGoBack()
  const writes = useSessionWrites()
  const toast = useToast()
  const [settling, setSettling] = useState(false)
  const [statusFor, setStatusFor] = useState<string | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [showingQr, setShowingQr] = useState(false)
  const back = paths.sessions(group.id, session.date.slice(0, 7))
  const nameOf = (playerId: string) => data.players.find((p) => p.id === playerId)?.name ?? '…'
  const message = shareMessage(result, data.players)

  function setPaid(playerId: string, paid: boolean) {
    writes.updateParticipants(
      session.id,
      session.participants.map((p) => (p.playerId === playerId ? { ...p, paid } : p)),
    )
  }

  function setStatus(playerId: string, status: ParticipantStatus) {
    writes.updateParticipants(
      session.id,
      session.participants.map((p) => (p.playerId === playerId ? { ...p, status } : p)),
    )
  }

  function copyMessage() {
    navigator.clipboard
      .writeText(message)
      .then(() => toast('Đã sao chép nội dung'))
      .catch(() => toast('Không sao chép được. Hãy chọn và sao chép văn bản bên dưới.'))
  }

  // Nút mở QR Quỹ toàn màn hình, để Người chơi quét trả Phần chia; Nhóm chưa có QR Quỹ thì ẩn.
  const qrButton = group.fundQr && (
    <Button icon="qr" aria-label="Mở QR Quỹ" onClick={() => setShowingQr(true)} />
  )

  return (
    <Screen withDock>
      {/* Chỉ thứ, ngày và Giờ chơi, không có chữ "Buổi chơi": ở bề rộng 375px kèm nút quay lại và nút Sửa,
          tiêu đề đầy đủ bị cắt. */}
      <TopBar
        title={sessionTitle(session.date, session.playTime)}
        backTo={back}
        actions={
          canWrite && <IconButton icon="edit" label="Sửa Buổi chơi" onClick={() => navigate(paths.editSession(group.id, session.id))} />
        }
      />
      <section className="hero" aria-label="Phần chia mỗi người">
        <div className="label">
          Phần chia mỗi người{result.unsettled ? ' (tạm tính)' : ''} {result.unsettled && <Tag tone="warn">Chưa chốt cầu</Tag>}
        </div>
        <div className="figure" data-testid="session-share">
          {formatVnd(result.baseShare)}
        </div>
        <div className="label hero-meta">
          <span>
            <Icon name="clock" />
            <span className="time-tag">{playTimeText(session.playTime)}</span>
          </span>
          <span>
            <Icon name="users" />
            {formatVnd(result.totalCost)} / {result.splitCount}
          </span>
          <span>
            <Icon name="shuttlecock" />
            {!canWrite ? (
              <span aria-label={result.unsettled ? 'Số cầu: chưa nhập' : `${formatNumber(result.shuttlesUsed ?? 0)} quả cầu`}>
                {result.unsettled ? '?' : `${formatNumber(result.shuttlesUsed ?? 0)} quả`}
              </span>
            ) : result.unsettled ? (
              // Chưa nhập số cầu: chỉ hiện "?", bấm để Chốt cầu.
              <LinkButton className="on-hero" aria-label="Số cầu: chưa nhập" onClick={() => setSettling(true)}>
                ?
              </LinkButton>
            ) : (
              <LinkButton
                className="on-hero"
                aria-label={`Sửa số cầu: ${formatNumber(result.shuttlesUsed ?? 0)} quả cầu`}
                onClick={() => setSettling(true)}
              >
                {formatNumber(result.shuttlesUsed ?? 0)} quả
              </LinkButton>
            )}
          </span>
        </div>
      </section>

      <div className="pad">
        {result.warnings.map((w) => (
          <p key={w.kind} className="warning" role="status">
            <Icon name="alert" />
            <span>{sessionWarningText(w)}</span>
          </p>
        ))}

        <Panel
          icon="users"
          title="Người tham gia"
          label="Người tham gia"
          aside={<span className="panel-count">{result.shares.length}</span>}
        >
          <div role="list" aria-label="Phần chia từng người">
            {result.shares.map((line) => (
              <ShareRow
                key={line.playerId}
                line={line}
                name={nameOf(line.playerId)}
                session={session}
                unsettled={result.unsettled}
                onStatus={canWrite ? () => setStatusFor(line.playerId) : undefined}
                onPaid={canWrite ? (paid) => setPaid(line.playerId, paid) : undefined}
              />
            ))}
          </div>
          {result.shares.length === 0 && <p className="panel-note">Buổi chơi chưa có Người tham gia.</p>}
          {canWrite && result.unsettled && result.shares.length > 0 && (
            <p className="panel-note">Chỉ đánh dấu đã trả được sau khi Chốt cầu.</p>
          )}
        </Panel>

        <Panel icon="cash" title="Chi phí" label="Chi phí của Buổi chơi">
          <ListRow title="Tiền sân" trailing={<span className="amount">{formatVnd(result.courtFee)}</span>} />
          <ListRow
            title={
              result.unsettled
                ? 'Tiền cầu'
                : `Tiền cầu · ${formatNumber(result.shuttlesUsed ?? 0)} quả × ${result.unitCost === null ? '—' : formatVnd(result.unitCost)}`
            }
            subtitle={result.unsettled ? undefined : 'Theo Giá bình quân của Kho cầu'}
            trailing={
              <>
                {canWrite && (
                  <IconButton
                    icon="edit"
                    className="compact leading"
                    label={result.unsettled ? 'Nhập số cầu' : 'Sửa số cầu'}
                    onClick={() => setSettling(true)}
                  />
                )}
                <span className="amount">{result.unsettled ? 'Chưa nhập' : formatVnd(result.shuttleCost)}</span>
              </>
            }
          />
          {result.sharedCosts.map((c) => (
            <ListRow key={c.id} title={c.description} subtitle="Chi phí chung" trailing={<span className="amount">{formatVnd(c.amount)}</span>} />
          ))}
          <div className="panel-total">
            <ListRow
              title={<b>Tổng chi phí</b>}
              trailing={
                <b className="amount" data-testid="session-total">
                  {formatVnd(result.totalCost)}
                </b>
              }
            />
            <ListRow title="Mẫu số chia" trailing={<span className="amount" data-testid="split-count">{result.splitCount} người</span>} />
          </div>
        </Panel>

        <Panel icon="list" title="Văn bản gửi nhóm chat" label="Văn bản gửi nhóm chat">
          <p className="share-message" data-testid="share-message">
            {message}
          </p>
        </Panel>

        {canWrite && (
          <div style={{ marginTop: 24 }}>
            <OptionRow icon="trash" title="Xoá Buổi chơi" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
          </div>
        )}
      </div>

      <Dock>
        {result.unsettled && canWrite ? (
          <>
            <Button icon="copy" aria-label="Sao chép nội dung" onClick={copyMessage} />
            {qrButton}
            <Button variant="primary" full onClick={() => setSettling(true)}>
              Chốt cầu
            </Button>
          </>
        ) : (
          <>
            <Button variant="primary" icon="copy" full onClick={copyMessage}>
              Sao chép nội dung
            </Button>
            {qrButton}
          </>
        )}
      </Dock>
      <FundQrFullscreen open={showingQr} onClose={() => setShowingQr(false)} />

      <SettleSheet open={settling} session={session} onClose={() => setSettling(false)} />
      <StatusSheet
        line={result.shares.find((line) => line.playerId === statusFor) ?? null}
        name={statusFor ? nameOf(statusFor) : ''}
        onPick={(status) => {
          if (statusFor) setStatus(statusFor, status)
          setStatusFor(null)
        }}
        onClose={() => setStatusFor(null)}
      />
      <ConfirmDelete
        open={confirmingDelete}
        what={`Buổi chơi ${formatDayMonth(session.date)}`}
        consequence="Số dư, Kho cầu và Công nợ sẽ được tính lại như chưa có Buổi chơi này."
        onConfirm={() => {
          goBack(back)
          writes.removeSession(session.id)
          toast(`Đã xoá Buổi chơi ${formatDayMonth(session.date)}`)
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}

const STATUSES: ParticipantStatus[] = ['present', 'absentCounted', 'absentNotCounted']

/**
 * Một dòng Phần chia: tên, nút đổi trạng thái (bấm để đổi nhanh), nhãn đã trả/chưa trả nổi bật, số
 * tiền và công tắc đã trả.
 */
function ShareRow({
  line,
  name,
  session,
  unsettled,
  onStatus,
  onPaid,
}: {
  line: ShareLine
  name: string
  session: Session
  unsettled: boolean
  /** Không có (Người xem) thì trạng thái chỉ là chữ, không bấm để đổi được. */
  onStatus?: () => void
  /** Không có (Người xem) thì không có công tắc đã trả. */
  onPaid?: (paid: boolean) => void
}) {
  const details: string[] = []
  const personal = session.participants.find((p) => p.playerId === line.playerId)?.personalCosts ?? []
  if (personal.length > 0) {
    details.push(`Chi phí riêng: ${personal.map((c) => `${c.description} ${formatVnd(c.amount)}`).join(', ')}`)
  }
  if (line.role === 'guest' && line.inSplitCount && unsettled) details.push('tạm tính')

  const guestShare = line.role === 'guest' && line.inSplitCount
  const paidTag =
    unsettled || line.amountDue === 0 ? null : line.paid ? (
      <Tag tone="good">{guestShare ? 'Đã trả' : 'Đã hoàn lại Chi phí riêng'}</Tag>
    ) : (
      <Tag tone="warn">{guestShare ? 'Chưa trả' : `Chưa hoàn lại ${formatVnd(line.amountDue)}`}</Tag>
    )

  return (
    <div role="listitem" aria-label={name} className="list-row share-row">
      <Initials name={name} />
      <div className="grow">
        <div className="share-row-line">
          <b className="grow">{name}</b>
          <Tag tone={line.role === 'member' ? 'member' : 'guest'}>{line.role === 'member' ? 'Cố định' : 'Khách'}</Tag>
          {paidTag}
        </div>
        <div className="share-row-line">
          {onStatus ? (
            <button type="button" className="status-chip" aria-label={`Đổi trạng thái của ${name}`} onClick={onStatus}>
              {participantStatusText(line.status)}
              <Icon name="down" />
            </button>
          ) : (
            <span className="status-chip static">{participantStatusText(line.status)}</span>
          )}
          <span className="grow" />
          <span className={line.role === 'guest' && line.amountDue > 0 && !line.paid && !unsettled ? 'amount owed' : 'amount'}>
            {formatVnd(line.role === 'guest' ? line.amountDue : line.share)}
          </span>
          {line.amountDue > 0 && onPaid && (
            <Toggle label={`${name}: ${paidLabel(line)}`} pressed={!unsettled && line.paid} disabled={unsettled} onChange={onPaid} />
          )}
        </div>
        {details.length > 0 && <small>{details.join(' · ')}</small>}
      </div>
    </div>
  )
}

/** Sheet đổi nhanh trạng thái của một Người tham gia ngay trên màn chi tiết. */
function StatusSheet({
  line,
  name,
  onPick,
  onClose,
}: {
  line: ShareLine | null
  name: string
  onPick: (status: ParticipantStatus) => void
  onClose: () => void
}) {
  // Giữ dòng đang đổi trong lúc sheet trượt xuống.
  const [shown, setShown] = useState<{ line: ShareLine; name: string } | null>(null)
  if (line && (shown?.line !== line || shown.name !== name)) setShown({ line, name })
  const present = usePresence(line !== null)
  if (!present || !shown) return null
  return (
    <Sheet open={line !== null} title={`Trạng thái của ${shown.name}`} onClose={onClose}>
      <div role="list" aria-label="Trạng thái">
        {STATUSES.map((status) => (
          <div role="listitem" key={status}>
            <OptionRow
              title={participantStatusText(status)}
              subtitle={statusHint(status, shown.line.role)}
              trailing={status === shown.line.status ? <Icon name="check" /> : null}
              onClick={() => (status === shown.line.status ? onClose() : onPick(status))}
            />
          </div>
        ))}
      </div>
    </Sheet>
  )
}

function statusHint(status: ParticipantStatus, role: 'member' | 'guest'): string {
  if (status === 'present') return role === 'member' ? 'Tính vào Mẫu số chia, Quỹ gánh phần' : 'Tính vào Mẫu số chia, trả Phần chia'
  if (status === 'absentCounted') return role === 'member' ? 'Vẫn tính vào Mẫu số chia' : 'Vẫn trả Phần chia'
  return 'Không tính vào Mẫu số chia'
}

/** Sheet Chốt cầu (user story 45), hoặc sửa nhanh số quả cầu của Buổi chơi đã Chốt cầu. */
function SettleSheet({ open, session, onClose }: { open: boolean; session: Session; onClose: () => void }) {
  const present = usePresence(open)
  return present ? <Settle open={open} session={session} onClose={onClose} /> : null
}

function Settle({ open, session, onClose }: { open: boolean; session: Session; onClose: () => void }) {
  const writes = useSessionWrites()
  const toast = useToast()
  const editing = session.shuttlesUsed !== null
  const [shuttlesUsed, setShuttlesUsed] = useState(session.shuttlesUsed ?? 0)
  const draft = useMemo(() => ({ ...session, shuttlesUsed }), [session, shuttlesUsed])
  const { result, stockAfter } = useSessionPreview(draft)
  const exceed = result.warnings.find((w) => w.kind === 'shuttlesExceedStock')

  function settle() {
    writes.settleSession(session.id, shuttlesUsed)
    toast(editing ? `Đã sửa số cầu: ${shuttlesUsed} quả` : `Đã Chốt cầu: ${shuttlesUsed} quả`)
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={editing ? 'Sửa số cầu' : 'Chốt cầu'}
      onClose={onClose}
      footer={
        <Button variant="primary" full disabled={editing && shuttlesUsed === session.shuttlesUsed} onClick={settle}>
          {editing ? `Lưu ${shuttlesUsed} quả` : `Chốt ${shuttlesUsed} quả`}
        </Button>
      }
    >
      <NumberStepperField
        label="Số quả cầu đã dùng"
        unit="quả"
        value={shuttlesUsed}
        onChange={setShuttlesUsed}
        hint={`Kho cầu sau Buổi chơi này: ${formatNumber(stockAfter ?? 0)} quả`}
      />
      {exceed && (
        <p className="warning" role="status">
          <Icon name="alert" />
          <span>Kho cầu sẽ bị âm. Vẫn {editing ? 'lưu' : 'Chốt cầu'} được.</span>
        </p>
      )}
      <p className="note">
        Phần chia mỗi người {editing ? 'sau khi sửa' : 'sau khi Chốt cầu'}: <b data-testid="settle-share">{formatVnd(result.baseShare)}</b>
      </p>
    </Sheet>
  )
}
