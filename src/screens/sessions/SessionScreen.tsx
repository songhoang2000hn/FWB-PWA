import { useMemo, useState } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { shareMessage, type Session, type SessionResult, type ShareLine } from '../../domain'
import {
  Button,
  ConfirmDelete,
  Dock,
  Icon,
  IconButton,
  ListRow,
  NumberStepperField,
  OptionRow,
  Screen,
  SectionTitle,
  Sheet,
  Tag,
  Toggle,
  TopBar,
  formatDayMonth,
  formatNumber,
  formatVnd,
  useToast,
} from '../../ui'
import { participantStatusText } from '../roster'
import { useSessionPreview } from './sessionPreview'
import { paidLabel, sessionTitle, sessionWarningText } from './sessionText'
import { useSessionWrites } from './sessionWrites'

/**
 * Chi tiết một Buổi chơi: Phần chia (tạm tính khi Chưa chốt cầu), Mẫu số chia, tổng chi phí, cảnh
 * báo; Chốt cầu, đánh dấu đã trả, sao chép văn bản Phần chia, sửa, xoá (user stories 44–57).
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
        <p className="empty">Không tìm thấy Buổi chơi này. Có thể đã bị xoá.</p>
      </Screen>
    )
  }
  return <SessionDetail key={session.id} session={session} result={result} />
}

function SessionDetail({ session, result }: { session: Session; result: SessionResult }) {
  const { group, data } = useCurrentGroup()
  const [, navigate] = useLocation()
  const writes = useSessionWrites()
  const toast = useToast()
  const [settling, setSettling] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const back = paths.sessions(group.id, session.date.slice(0, 7))
  const nameOf = (playerId: string) => data.players.find((p) => p.id === playerId)?.name ?? '…'
  const message = shareMessage(result, data.players)

  function setPaid(playerId: string, paid: boolean) {
    writes.updateParticipants(
      session.id,
      session.participants.map((p) => (p.playerId === playerId ? { ...p, paid } : p)),
    )
  }

  function copyMessage() {
    navigator.clipboard
      .writeText(message)
      .then(() => toast('Đã sao chép văn bản Phần chia'))
      .catch(() => toast('Không sao chép được. Hãy chọn và sao chép văn bản bên dưới.'))
  }

  return (
    <Screen withDock>
      <TopBar
        title={`Buổi chơi ${sessionTitle(session.date)}`}
        backTo={back}
        actions={<IconButton icon="edit" label="Sửa Buổi chơi" onClick={() => navigate(paths.editSession(group.id, session.id))} />}
      />
      <section className="hero" aria-label="Phần chia mỗi người">
        <div className="label">
          Phần chia mỗi người{result.unsettled ? ' (tạm tính)' : ''} {result.unsettled && <Tag tone="warn">Chưa chốt cầu</Tag>}
        </div>
        <div className="figure" data-testid="session-share">
          {formatVnd(result.baseShare)}
        </div>
        <div className="label">
          {formatVnd(result.totalCost)} chia {result.splitCount} người
          {result.unsettled ? ' · chưa nhập số cầu' : ` · ${formatNumber(result.shuttlesUsed ?? 0)} quả cầu`}
        </div>
      </section>

      <div className="pad">
        {result.warnings.map((w) => (
          <p key={w.kind} className="warning" role="status">
            <Icon name="alert" />
            <span>{sessionWarningText(w)}</span>
          </p>
        ))}

        <SectionTitle>Người tham gia ({result.shares.length})</SectionTitle>
        <div role="list" aria-label="Phần chia từng người">
          {result.shares.map((line) => (
            <div role="listitem" key={line.playerId} aria-label={nameOf(line.playerId)}>
              <ListRow
                title={
                  <>
                    <b>{nameOf(line.playerId)}</b>{' '}
                    <Tag tone={line.role === 'member' ? 'member' : 'guest'}>{line.role === 'member' ? 'Cố định' : 'Khách'}</Tag>
                  </>
                }
                subtitle={shareSubtitle(line, session, result.unsettled)}
                trailing={
                  <>
                    <span className={line.role === 'guest' && line.amountDue > 0 && !line.paid && !result.unsettled ? 'amount owed' : 'amount'}>
                      {formatVnd(line.role === 'guest' ? line.amountDue : line.share)}
                    </span>
                    {line.amountDue > 0 && (
                      <Toggle
                        label={`${nameOf(line.playerId)}: ${paidLabel(line)}`}
                        pressed={!result.unsettled && line.paid}
                        disabled={result.unsettled}
                        onChange={(paid) => setPaid(line.playerId, paid)}
                      />
                    )}
                  </>
                }
              />
            </div>
          ))}
        </div>
        {result.shares.length === 0 && <p className="empty">Buổi chơi chưa có Người tham gia.</p>}
        {result.unsettled && <p className="note">Chỉ đánh dấu đã trả được sau khi Chốt cầu.</p>}

        <SectionTitle>Chi phí</SectionTitle>
        <section aria-label="Chi phí của Buổi chơi">
          <ListRow title="Tiền sân" trailing={<span className="amount">{formatVnd(result.courtFee)}</span>} />
          <ListRow
            title={
              result.unsettled
                ? 'Tiền cầu'
                : `Tiền cầu · ${formatNumber(result.shuttlesUsed ?? 0)} quả × ${result.unitCost === null ? '—' : formatVnd(result.unitCost)}`
            }
            subtitle={result.unsettled ? undefined : 'Theo Giá bình quân của Kho cầu'}
            trailing={<span className="amount">{result.unsettled ? 'Chưa nhập' : formatVnd(result.shuttleCost)}</span>}
          />
          {result.sharedCosts.map((c) => (
            <ListRow key={c.id} title={c.description} subtitle="Chi phí chung" trailing={<span className="amount">{formatVnd(c.amount)}</span>} />
          ))}
          <ListRow
            title={<b>Tổng chi phí</b>}
            trailing={
              <span className="amount" data-testid="session-total">
                {formatVnd(result.totalCost)}
              </span>
            }
          />
          <ListRow title="Mẫu số chia" trailing={<span className="amount" data-testid="split-count">{result.splitCount} người</span>} />
        </section>

        <SectionTitle>Văn bản gửi nhóm chat</SectionTitle>
        <p className="share-message" data-testid="share-message">
          {message}
        </p>

        <div style={{ marginTop: 24 }}>
          <OptionRow icon="edit" title="Sửa Buổi chơi" onClick={() => navigate(paths.editSession(group.id, session.id))} />
          <OptionRow icon="trash" title="Xoá Buổi chơi" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
        </div>
      </div>

      <Dock>
        {result.unsettled ? (
          <>
            <Button onClick={copyMessage}>Sao chép</Button>
            <Button variant="primary" full onClick={() => setSettling(true)}>
              Chốt cầu
            </Button>
          </>
        ) : (
          <Button variant="primary" full onClick={copyMessage}>
            Sao chép văn bản Phần chia
          </Button>
        )}
      </Dock>

      <SettleSheet open={settling} session={session} onClose={() => setSettling(false)} />
      <ConfirmDelete
        open={confirmingDelete}
        what={`Buổi chơi ${formatDayMonth(session.date)}`}
        consequence="Số dư, Kho cầu và Công nợ sẽ được tính lại như chưa có Buổi chơi này."
        onConfirm={() => {
          navigate(back, { replace: true })
          writes.removeSession(session.id)
          toast(`Đã xoá Buổi chơi ${formatDayMonth(session.date)}`)
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}

function shareSubtitle(line: ShareLine, session: Session, unsettled: boolean): string {
  const parts = [participantStatusText(line.status, line.role)]
  if (line.role === 'member' && line.inSplitCount) parts.push('Quỹ gánh Phần chia')
  const personal = session.participants.find((p) => p.playerId === line.playerId)?.personalCosts ?? []
  if (personal.length > 0) {
    parts.push(`Chi phí riêng: ${personal.map((c) => `${c.description} ${formatVnd(c.amount)}`).join(', ')}`)
  }
  if (line.role === 'guest' && line.inSplitCount && unsettled) parts.push('tạm tính')
  if (!unsettled && line.amountDue > 0) {
    if (line.role === 'guest' && line.inSplitCount) parts.push(line.paid ? 'Đã trả' : 'Chưa trả')
    else parts.push(line.paid ? 'Đã hoàn lại Chi phí riêng' : `Chưa hoàn lại ${formatVnd(line.amountDue)}`)
  }
  return parts.join(' · ')
}

/** Sheet Chốt cầu: nhập số quả cầu đã dùng (user story 45). */
function SettleSheet({ open, session, onClose }: { open: boolean; session: Session; onClose: () => void }) {
  return open ? <Settle session={session} onClose={onClose} /> : null
}

function Settle({ session, onClose }: { session: Session; onClose: () => void }) {
  const writes = useSessionWrites()
  const toast = useToast()
  const [shuttlesUsed, setShuttlesUsed] = useState(0)
  const draft = useMemo(() => ({ ...session, shuttlesUsed }), [session, shuttlesUsed])
  const { result, stockAfter } = useSessionPreview(draft)
  const exceed = result.warnings.find((w) => w.kind === 'shuttlesExceedStock')

  function settle() {
    writes.settleSession(session.id, shuttlesUsed)
    toast(`Đã Chốt cầu: ${shuttlesUsed} quả`)
    onClose()
  }

  return (
    <Sheet
      open
      title="Chốt cầu"
      onClose={onClose}
      footer={
        <Button variant="primary" full onClick={settle}>
          Chốt {shuttlesUsed} quả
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
          <span>Kho cầu sẽ bị âm. Vẫn Chốt cầu được.</span>
        </p>
      )}
      <p className="note">
        Phần chia mỗi người sau khi Chốt cầu: <b data-testid="settle-share">{formatVnd(result.baseShare)}</b>
      </p>
    </Sheet>
  )
}
