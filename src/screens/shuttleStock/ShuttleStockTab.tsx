import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { SHUTTLES_PER_TUBE, type ShuttleStockEntry, type YearMonth } from '../../domain'
import {
  Button,
  Dock,
  Icon,
  MoreLoader,
  SectionTitle,
  Tag,
  TopBar,
  formatMonth,
  formatNumber,
  formatTubes,
  formatVnd,
  useIncrementalList,
  type IconName,
} from '../../ui'
import { sessionTitle } from '../sessions'
import { averageCostLabel, purchaseQuantityText, stockChangeText } from './shuttleStockText'

/**
 * Tab Kho cầu: số quả hiện có (quy ra Ống cầu + quả lẻ), Giá bình quân hiện tại, và lịch sử Kho cầu
 * mới nhất trước — mỗi Lần nhập cầu, mỗi Buổi chơi đã Chốt cầu, tồn kho và Giá bình quân sau đó
 * (user stories 58–61). Mọi con số lấy từ `ledger.shuttleStock`.
 */
export function ShuttleStockTab() {
  const { group, ledger } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const { count, averageCost, history } = ledger.shuttleStock
  // Hiện dần theo dòng (mới nhất trước), rồi mới chia theo tháng.
  const list = useIncrementalList([...history].reverse())
  const months = groupByMonth(list.shown)

  return (
    <>
      <TopBar title="Kho cầu" />
      <section className="hero" aria-label="Kho cầu hiện có">
        <div className="label">Đang có</div>
        <div className="figure" data-testid="shuttle-count">
          {formatNumber(count)} quả
        </div>
        {/* Chưa đủ một Ống cầu (hoặc Kho cầu âm) thì phần quy đổi chỉ lặp lại số quả ở trên, nên bỏ. */}
        <div className="label hero-sub" data-testid="shuttle-summary">
          {count >= SHUTTLES_PER_TUBE && `${formatTubes(count)} · `}
          {averageCostLabel(averageCost)}
        </div>
      </section>
      <div className="pad">
        {months.map(({ month, entries }) => (
          <section key={month} aria-label={`Lịch sử Kho cầu ${formatMonth(month).toLowerCase()}`}>
            <SectionTitle>{formatMonth(month)}</SectionTitle>
            <div role="list">
              {entries.map((entry) => (
                <HistoryRow
                  key={entryKey(entry)}
                  entry={entry}
                  // Người xem chỉ mở được Buổi chơi; Lần nhập cầu và Mở sổ là form sửa.
                  onOpen={canWrite || entry.kind === 'session' ? () => navigate(entryPath(group.id, entry)) : undefined}
                />
              ))}
            </div>
          </section>
        ))}
        {list.loader && <MoreLoader {...list.loader} />}
      </div>
      {canWrite && (
        <Dock aboveTabs>
          <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newShuttlePurchase(group.id))}>
            Nhập cầu
          </Button>
        </Dock>
      )}
    </>
  )
}

/** Biểu tượng và màu của từng loại dòng lịch sử Kho cầu. */
const KIND_ICON: Record<ShuttleStockEntry['kind'], { icon: IconName; tone: string }> = {
  purchase: { icon: 'inbox', tone: 'in' },
  session: { icon: 'shuttlecock', tone: 'out' },
  opening: { icon: 'book', tone: 'neutral' },
}

function HistoryRow({ entry, onOpen }: { entry: ShuttleStockEntry; onOpen?: () => void }) {
  const { data } = useCurrentGroup()
  let title: string
  let detail: string
  let date = sessionTitle(entry.date)
  if (entry.kind === 'purchase') {
    const purchase = data.shuttlePurchases.find((p) => p.id === entry.purchaseId)
    title = `Nhập ${purchase ? purchaseQuantityText(purchase) : `${formatNumber(entry.change)} quả`}`
    detail = `Chi ${formatVnd(entry.amount)}`
  } else if (entry.kind === 'session') {
    title = 'Buổi chơi'
    detail = 'Dùng cho Buổi chơi'
    date = sessionTitle(entry.date, data.sessions.find((s) => s.id === entry.sessionId)?.playTime)
  } else {
    title = 'Mở sổ'
    detail = 'Tồn kho ban đầu'
  }
  const shortage = entry.kind === 'session' ? entry.shortage : 0
  const kind = KIND_ICON[entry.kind]

  const content = (
    <>
      <b>{title}</b>
      <span className="row-date">{date}</span>
      <small>{detail}</small>
      <small>
        Còn {formatNumber(entry.count)} quả · {averageCostLabel(entry.averageCost)}
      </small>
      {shortage > 0 && <Tag tone="warn">Dùng quá Kho cầu {formatNumber(shortage)} quả</Tag>}
    </>
  )

  return (
    <div role="listitem" className={onOpen ? 'list-row row-link history-row' : 'list-row history-row'}>
      <span className={`kind-icon ${kind.tone}`} aria-hidden="true">
        <Icon name={kind.icon} />
      </span>
      {onOpen ? (
        <button type="button" className="row-button" onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className="grow">{content}</div>
      )}
      <span className={entry.change < 0 ? 'amount out' : 'amount in'}>{stockChangeText(entry.change)}</span>
    </div>
  )
}

function groupByMonth(entries: ShuttleStockEntry[]): { month: YearMonth; entries: ShuttleStockEntry[] }[] {
  const months: { month: YearMonth; entries: ShuttleStockEntry[] }[] = []
  for (const entry of entries) {
    const month = entry.date.slice(0, 7)
    const last = months.at(-1)
    if (last?.month === month) last.entries.push(entry)
    else months.push({ month, entries: [entry] })
  }
  return months
}

function entryKey(entry: ShuttleStockEntry): string {
  if (entry.kind === 'purchase') return `purchase-${entry.purchaseId}`
  if (entry.kind === 'session') return `session-${entry.sessionId}`
  return 'opening'
}

/** Dòng Lần nhập cầu mở form sửa, dòng Buổi chơi mở chi tiết Buổi chơi, dòng Mở sổ mở sửa Mở sổ. */
function entryPath(groupId: string, entry: ShuttleStockEntry): string {
  if (entry.kind === 'purchase') return paths.shuttlePurchase(groupId, entry.purchaseId)
  if (entry.kind === 'session') return paths.session(groupId, entry.sessionId)
  return paths.groupSettings(groupId)
}
