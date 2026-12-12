import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { unsettledPastSessions } from '../../domain'
import {
  Button,
  Dock,
  Icon,
  IconButton,
  LinkButton,
  ListRow,
  formatMonth,
  formatNumber,
  formatSignedVnd,
  formatTubes,
  formatVnd,
  type IconName,
  Initials,
  useTopBarExtra,
} from '../../ui'
import { GroupButton, GroupSwitcherSheet } from '../GroupSwitcher'
import { ShortcutStrip } from '../features'
import { LedgerRow, ledgerEntryKey, playerName } from '../fund'
import { SelfLinkBanner, useMyPlayer } from '../roster'
import { sessionTitle } from '../sessions'
import { averageCostText } from '../shuttleStock'
import { MyBlock } from './MyBlock'

/** Số người nợ hiện trên Tổng quan; xem hết ở màn hình Công nợ. */
const DEBTORS_SHOWN = 4
/** Số dòng sổ gần nhất hiện trên Tổng quan. */
const RECENT_ENTRIES = 4

/**
 * Tab Tổng quan (user stories 12–17): khối "Tôi" khi đã Liên kết (issue #64), gợi ý Liên kết khi Thủ quỹ chưa có
 * Người chơi của mình (Nhóm cũ), Số dư, dải lối tắt (trang Tính năng), cảnh báo Buổi chơi Chưa chốt cầu đã qua ngày, Công nợ
 * (tổng và số người nợ), thu/chi tháng này, Kho cầu và Giá bình quân, vài dòng sổ gần nhất.
 * Mọi con số lấy từ `ledger`. Người xem không thấy Dock, link Kiểm quỹ và gợi ý Liên kết.
 */
export function OverviewTab() {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const [switching, setSwitching] = useState(false)
  const canWrite = useCanWrite()
  const myPlayer = useMyPlayer()
  const topBarExtra = useTopBarExtra()

  const overdue = unsettledPastSessions(ledger)
  const debtTotal = ledger.debts.reduce((sum, d) => sum + d.total, 0)
  const month = today.slice(0, 7)
  const summary = ledger.fund.monthlySummaries.find((s) => s.month === month)
  const recent = ledger.fund.entries.slice(-RECENT_ENTRIES).reverse()
  const { count, averageCost } = ledger.shuttleStock
  const warnings = ledger.fund.warnings

  return (
    <>
      <header className="topbar">
        <span className="logo">
          <img src="/favicon.svg" alt="FWB" width={32} height={32} />
        </span>
        <GroupButton name={group.name} viewer={!canWrite} onClick={() => setSwitching(true)} />
        {topBarExtra}
      </header>
      <h1 className="visually-hidden">Tổng quan</h1>
      {canWrite && <SelfLinkBanner />}
      {myPlayer && <MyBlock player={myPlayer} />}
      <section className="hero" aria-label="Số dư Quỹ">
        <div className="label">Số dư Quỹ</div>
        <div className="figure" data-testid="fund-balance">
          {formatVnd(ledger.fund.balance)}
        </div>
        {canWrite && (
          <div className="label">
            Đếm lại tiền mặt?{' '}
            <LinkButton className="on-hero" onClick={() => navigate(paths.cashCount(group.id))}>
              Kiểm quỹ
            </LinkButton>
          </div>
        )}
      </section>
      <ShortcutStrip />

      {overdue.length > 0 && (
        <OverviewSection tone="warn" icon="alert" title="Chưa chốt cầu" aside={<span>{overdue.length} buổi đã qua ngày</span>}>
          <p className="note">Nhập số quả cầu đã dùng để Phần chia thành chính thức và Khách bắt đầu nợ Quỹ.</p>
          <div role="list" aria-label="Buổi chơi Chưa chốt cầu đã qua ngày">
            {overdue.map((session) => (
              <div role="listitem" key={session.sessionId} className="list-row row-link">
                <button type="button" className="row-button" onClick={() => navigate(paths.session(group.id, session.sessionId))}>
                  <b>Buổi chơi {sessionTitle(session.date, session.playTime)}</b>
                  <small>Chưa chốt cầu</small>
                </button>
                <Icon name="chevron" />
              </div>
            ))}
          </div>
        </OverviewSection>
      )}

      {warnings.length > 0 && (
        <div className="pad">
          <p className="warning" role="status">
            <Icon name="alert" />
            <span>
              Sổ có {warnings.length} khoản Phí tháng cần kiểm tra.{' '}
              <LinkButton onClick={() => navigate(paths.ledger(group.id))}>Xem trong Sổ</LinkButton>
            </span>
          </p>
        </div>
      )}

      {/* Không ai nợ Quỹ thì ẩn khối Công nợ. */}
      {ledger.debts.length > 0 && (
        <OverviewSection
          tone="debt"
          icon="alert"
          title="Công nợ"
          link={{ label: 'Mở Công nợ', onClick: () => navigate(paths.debts(group.id)) }}
          aside={
            <span className="amount" data-testid="overview-debts-total">
              {formatVnd(debtTotal)}
            </span>
          }
        >
          <p className="note" data-testid="overview-debtor-count">
            {ledger.debts.length} người đang nợ
          </p>
          <div role="list" aria-label="Người đang nợ">
            {ledger.debts.slice(0, DEBTORS_SHOWN).map((debt) => (
              <div role="listitem" key={debt.playerId} className="list-row row-link">
                <Initials name={playerName(data, debt.playerId)} />
                <button type="button" className="row-button" onClick={() => navigate(paths.debts(group.id))}>
                  <b>{playerName(data, debt.playerId)}</b>
                  <small>{debt.items.length} khoản</small>
                </button>
                <span className="amount owed">{formatVnd(debt.total)}</span>
              </div>
            ))}
          </div>
          <LinkButton onClick={() => navigate(paths.debts(group.id))}>
            {ledger.debts.length > DEBTORS_SHOWN ? `Xem cả ${ledger.debts.length} người` : 'Xem Công nợ'}
          </LinkButton>
        </OverviewSection>
      )}

      {summary && (
        <OverviewSection
          tone="month"
          icon="chart"
          title={formatMonth(month)}
          link={{ label: `Mở Sổ ${formatMonth(month).toLowerCase()}`, onClick: () => navigate(paths.ledger(group.id, month)) }}
        >
          <ListRow title="Thu" trailing={<span className="amount in" data-testid="overview-month-income">{formatSignedVnd(summary.income)}</span>} />
          <ListRow title="Chi" trailing={<span className="amount out" data-testid="overview-month-expense">{formatSignedVnd(-summary.expense)}</span>} />
          <ListRow
            title={<b>Chênh lệch</b>}
            trailing={
              <b className="amount" data-testid="overview-month-net">
                {formatSignedVnd(summary.net)}
              </b>
            }
          />
        </OverviewSection>
      )}

      <OverviewSection
        tone="stock"
        icon="shuttleStock"
        title="Kho cầu"
        link={{ label: 'Mở Kho cầu', onClick: () => navigate(paths.shuttleStock(group.id)) }}
        aside={
          <span className="amount" data-testid="overview-shuttle-count">
            {formatNumber(count)} quả
          </span>
        }
      >
        <ListRow
          title="Giá bình quân"
          subtitle={formatTubes(count)}
          trailing={
            <span className="amount" data-testid="overview-average-cost">
              {averageCostText(averageCost)}
            </span>
          }
        />
      </OverviewSection>

      <OverviewSection
        tone="log"
        icon="list"
        title="Thu chi gần đây"
        link={{ label: 'Xem tất cả Thu chi', onClick: () => navigate(paths.ledger(group.id)) }}
      >
        <div role="list" aria-label="Thu chi gần đây">
          {recent.map((entry) => (
            <LedgerRow key={ledgerEntryKey(entry)} entry={entry} showBalance={false} />
          ))}
        </div>
        {recent.length === 0 && <p className="note">Chưa có khoản thu chi nào.</p>}
      </OverviewSection>

      {canWrite && (
        <Dock aboveTabs>
          <Button style={{ flex: 1 }} onClick={() => navigate(paths.newShuttlePurchase(group.id))}>
            Nhập cầu
          </Button>
          <Button style={{ flex: 2 }} variant="primary" icon="plus" onClick={() => navigate(paths.newSession(group.id))}>
            Thêm Buổi chơi
          </Button>
        </Dock>
      )}
      <GroupSwitcherSheet open={switching} onClose={() => setSwitching(false)} currentGroupId={group.id} />
    </>
  )
}

/** Một khối của Tổng quan: đầu khối có màu theo loại (icon, tên, phần phụ bên phải), nội dung bên dưới. */
function OverviewSection({
  tone,
  icon,
  title,
  aside,
  link,
  children,
}: {
  tone: 'warn' | 'debt' | 'month' | 'stock' | 'log'
  icon: IconName
  title: string
  aside?: ReactNode
  /** Lối tắt sang màn hình đầy đủ của khối (mũi tên ở góc phải đầu khối). */
  link?: { label: string; onClick: () => void }
  children: ReactNode
}) {
  return (
    <section className={`overview-section ${tone}`} aria-label={title}>
      <header>
        <Icon name={icon} />
        <h2 className="grow">{title}</h2>
        {aside}
        {link && <IconButton icon="chevron" className="compact" label={link.label} onClick={link.onClick} />}
      </header>
      <div className="body">{children}</div>
    </section>
  )
}
