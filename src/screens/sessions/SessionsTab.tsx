import { useLocation, useSearch } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { compareSessions, type Session, type SessionResult, type YearMonth } from '../../domain'
import {
  Button,
  Dock,
  Initials,
  MonthField,
  MoreLoader,
  Tag,
  TopBar,
  formatDayMonth,
  formatNumber,
  formatVnd,
  formatWeekday,
  Empty,
  useIncrementalList,
} from '../../ui'
import { playTimeText, unpaidLines } from './sessionText'

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/** Tab Buổi chơi: danh sách theo tháng, mới nhất trước (cùng ngày theo giờ bắt đầu), nhãn Chưa chốt cầu (user story 54). */
export function SessionsTab() {
  const { group, data, ledger, today } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const requested = new URLSearchParams(useSearch()).get('month')
  const month: YearMonth = requested && MONTH_PATTERN.test(requested) ? requested : today.slice(0, 7)

  const sessions = data.sessions
    .filter((s) => s.date.startsWith(month))
    .sort((a, b) => compareSessions(b, a))
  const list = useIncrementalList(sessions, month)

  return (
    <>
      <TopBar title="Buổi chơi" />
      <div className="pad">
        <MonthField label="Tháng" value={month} onChange={(m) => navigate(paths.sessions(group.id, m), { replace: true })} />
        <div role="list" aria-label="Buổi chơi trong tháng">
          {list.shown.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              result={ledger.sessions[session.id]!}
              onOpen={() => navigate(paths.session(group.id, session.id))}
            />
          ))}
        </div>
        {list.loader && <MoreLoader {...list.loader} />}
        {sessions.length === 0 && <Empty>Tháng này chưa có Buổi chơi nào.</Empty>}
      </div>
      {canWrite && (
        <Dock aboveTabs>
          <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newSession(group.id))}>
            Thêm Buổi chơi
          </Button>
        </Dock>
      )}
    </>
  )
}

function SessionRow({ session, result, onOpen }: { session: Session; result: SessionResult; onOpen: () => void }) {
  const unpaid = result.unsettled ? 0 : unpaidLines(result).length
  const anyDue = result.shares.some((line) => line.amountDue > 0)
  const weekday = formatWeekday(session.date)
  const weekend = weekday === 'T7' || weekday === 'CN'
  return (
    <div role="listitem" className="list-row row-link">
      <Initials text={weekday} tone={weekend ? 'weekend' : 'weekday'} shape="square" />
      <button type="button" className="row-button" onClick={onOpen}>
        <b>
          {formatDayMonth(session.date)} · {playTimeText(session.playTime)}
        </b>
        <small>
          {result.shares.length} người ·{' '}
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
