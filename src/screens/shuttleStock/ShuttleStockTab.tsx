import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import type { ShuttleStockEntry, YearMonth } from '../../domain'
import { Button, Dock, SectionTitle, Tag, TopBar, formatDayMonth, formatMonth, formatNumber, formatTubes, formatVnd } from '../../ui'
import { sessionTitle } from '../sessions'
import { averageCostText, purchaseQuantityText, stockChangeText } from './shuttleStockText'

/**
 * Tab Kho cầu: số quả hiện có (quy ra Ống cầu + quả lẻ), Giá bình quân hiện tại, và lịch sử Kho cầu
 * mới nhất trước — mỗi Lần nhập cầu, mỗi Buổi chơi đã Chốt cầu, tồn kho và Giá bình quân sau đó
 * (user stories 58–61). Mọi con số lấy từ `ledger.shuttleStock`.
 */
export function ShuttleStockTab() {
  const { group, ledger } = useCurrentGroup()
  const [, navigate] = useLocation()
  const { count, averageCost, history } = ledger.shuttleStock
  const months = groupByMonth([...history].reverse())

  return (
    <>
      <TopBar title="Kho cầu" />
      <section className="hero" aria-label="Kho cầu hiện có">
        <div className="label">Đang có</div>
        <div className="figure" data-testid="shuttle-count">
          {formatNumber(count)} quả
        </div>
        <div className="label" data-testid="shuttle-summary">
          {formatTubes(count)} · Giá bình quân {averageCostText(averageCost)}
        </div>
      </section>
      <div className="pad">
        {months.map(({ month, entries }) => (
          <section key={month} aria-label={`Lịch sử Kho cầu ${formatMonth(month).toLowerCase()}`}>
            <SectionTitle>{formatMonth(month)}</SectionTitle>
            <div role="list">
              {entries.map((entry) => (
                <HistoryRow key={entryKey(entry)} entry={entry} onOpen={() => navigate(entryPath(group.id, entry))} />
              ))}
            </div>
          </section>
        ))}
      </div>
      <Dock aboveTabs>
        <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newShuttlePurchase(group.id))}>
          Nhập cầu
        </Button>
      </Dock>
    </>
  )
}

function HistoryRow({ entry, onOpen }: { entry: ShuttleStockEntry; onOpen: () => void }) {
  const { data } = useCurrentGroup()
  let title: string
  let detail: string
  if (entry.kind === 'purchase') {
    const purchase = data.shuttlePurchases.find((p) => p.id === entry.purchaseId)
    title = `Nhập ${purchase ? purchaseQuantityText(purchase) : `${formatNumber(entry.change)} quả`}`
    detail = `${formatDayMonth(entry.date)} · Chi ${formatVnd(entry.amount)}`
  } else if (entry.kind === 'session') {
    title = `Buổi chơi ${sessionTitle(entry.date)}`
    detail = `${formatDayMonth(entry.date)} · Dùng cho Buổi chơi`
  } else {
    title = 'Mở sổ'
    detail = `${formatDayMonth(entry.date)} · Tồn kho ban đầu`
  }
  const shortage = entry.kind === 'session' ? entry.shortage : 0

  return (
    <div role="listitem" className="list-row">
      <button type="button" className="row-button" onClick={onOpen}>
        <b>{title}</b>
        <small>{detail}</small>
        <small>
          Còn {formatNumber(entry.count)} quả · Giá bình quân {averageCostText(entry.averageCost)}
        </small>
        {shortage > 0 && <Tag tone="warn">Dùng quá Kho cầu {formatNumber(shortage)} quả</Tag>}
      </button>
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
