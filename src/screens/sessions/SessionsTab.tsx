import { useLocation, useSearch } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import type { Session, SessionResult, YearMonth } from '../../domain'
import { Button, Dock, Initials, MonthField, Tag, TopBar, formatDayMonth, formatNumber, formatVnd, formatWeekday } from '../../ui'
import { unpaidLines } from './sessionText'

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** Tab Buổi chơi: danh sách theo tháng, mới nhất trước, nhãn Chưa chốt cầu (user story 54). */
export function SessionsTab() {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const requested = new URLSearchParams(useSearch()).get('month')
  const month: YearMonth = requested && MONTH_PATTERN.test(requested) ? requested : today.slice(0, 7)

  const sessions = data.sessions
    .filter((s) => s.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)

  return (
    <>
      <TopBar title="Buổi chơi" />
      <div className="pad">
        <MonthField label="Tháng" value={month} onChange={(m) => navigate(paths.sessions(group.id, m), { replace: true })} />
        <div role="list" aria-label="Buổi chơi trong tháng">
          {sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              result={ledger.sessions[session.id]!}
              onOpen={() => navigate(paths.session(group.id, session.id))}
            />
          ))}
        </div>
        {sessions.length === 0 && <p className="empty">Tháng này chưa có Buổi chơi nào.</p>}
      </div>
      <Dock aboveTabs>
        <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newSession(group.id))}>
          Thêm Buổi chơi
        </Button>
      </Dock>
    </>
  )
}

function SessionRow({ session, result, onOpen }: { session: Session; result: SessionResult; onOpen: () => void }) {
  const guests = result.shares.filter((line) => line.role === 'guest').length
  const unpaid = result.unsettled ? 0 : unpaidLines(result).length
  const anyDue = result.shares.some((line) => line.amountDue > 0)
  const weekday = formatWeekday(session.date)
  const weekend = weekday === 'T7' || weekday === 'CN'
  return (
    <div role="listitem" className="list-row">
      <Initials text={weekday} tone={weekend ? 'weekend' : 'weekday'} />
      <button type="button" className="row-button" onClick={onOpen}>
        <b>{formatDayMonth(session.date)}</b>
        <small>
          {result.splitCount} người tính phần · {guests} Khách ·{' '}
          {result.unsettled ? 'chưa nhập số cầu' : `${formatNumber(result.shuttlesUsed ?? 0)} quả`}
        </small>
      </button>
      <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
        <span className="amount">
          {result.unsettled ? '~' : ''}
          {formatVnd(result.baseShare)}/người
        </span>
        {result.unsettled ? (
          <Tag tone="warn">Chưa chốt cầu</Tag>
        ) : unpaid > 0 ? (
          <Tag tone="warn">{unpaid} người chưa trả</Tag>
        ) : (
          anyDue && <Tag tone="good">Đã thu đủ</Tag>
        )}
      </div>
    </div>
  )
}
