import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { effectiveMonthlyFee, membershipStatus, playerHistory, type Player } from '../../domain'
import { Button, IconButton, Initials, Tag, formatDayMonth, formatMonth, formatVnd, formatWeekday } from '../../ui'
import { FundQrFullscreen } from '../fundQr'
import { debtItemText, participantStatusText } from '../roster'
import { playTimeText } from '../sessions'

/** Số khoản Công nợ ghi ra ở dòng phụ "Công nợ của tôi". */
const DEBT_ITEMS_SHOWN = 2

/**
 * Khối "Tôi" ở đầu Tổng quan (kiểu A trong prototype nhánh `prototype/account-linking`): phần của Người chơi Liên kết
 * với Tài khoản đang đăng nhập, đưa lên trước Tổng quan của cả Nhóm (ADR 0010). Có Công nợ của tôi, Phí tháng này
 * (khi là Thành viên cố định), Buổi chơi gần nhất; đang nợ và Nhóm có QR Quỹ thì có nút Chuyển khoản vào Quỹ.
 * Người xem và Thủ quỹ đã Liên kết đều thấy.
 */
export function MyBlock({ player }: { player: Player }) {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const [showingQr, setShowingQr] = useState(false)
  const month = today.slice(0, 7)
  const history = playerHistory(data, ledger, player.id)
  const status = membershipStatus(data.memberships, player.id, month)
  const member = status.kind === 'member'
  const fee = member ? effectiveMonthlyFee(data.monthlyFees, month) : null
  const feePaid = data.monthlyFees.some((f) => f.month === month && Object.hasOwn(f.paidOn, player.id))
  const lastSession = history.sessions.find((s) => s.date <= today)
  const debt = history.debt

  return (
    <section className="overview-section me" aria-label="Tôi">
      <header>
        <Initials name={player.name} />
        <h2 className="grow">Tôi · {player.name}</h2>
        <Tag tone={member ? 'member' : 'guest'}>{member ? 'Cố định' : 'Khách'}</Tag>
        <IconButton icon="chevron" className="compact" label="Mở trang của tôi" onClick={() => navigate(paths.player(group.id, player.id))} />
      </header>
      <div className="body">
        <div className="list-row">
          <div className="grow">
            <b>Công nợ của tôi</b>
            <small>
              {debt
                ? debt.items
                    .slice(0, DEBT_ITEMS_SHOWN)
                    .map((item) => debtItemText(item, ledger.sessions))
                    .join(', ') + (debt.items.length > DEBT_ITEMS_SHOWN ? '…' : '')
                : 'Không nợ Quỹ'}
            </small>
          </div>
          {debt ? (
            <span className="amount owed" data-testid="my-debt">
              {formatVnd(debt.total)}
            </span>
          ) : (
            <Tag tone="good">Đã đủ</Tag>
          )}
        </div>
        {member && fee !== null && (
          <div className="list-row">
            <div className="grow">
              <b>Phí tháng {formatMonth(month).replace('Tháng ', '')}</b>
              <small>{formatVnd(fee)}</small>
            </div>
            <Tag tone={feePaid ? 'good' : 'warn'}>{feePaid ? 'Đã đóng' : 'Chưa đóng'}</Tag>
          </div>
        )}
        {lastSession && (
          <div className="list-row">
            <Initials text={formatWeekday(lastSession.date)} tone={isWeekend(lastSession.date) ? 'weekend' : 'weekday'} shape="square" />
            <div className="grow">
              <b>Buổi gần nhất · {formatDayMonth(lastSession.date)}</b>
              <small>
                {playTimeText(lastSession.playTime)} · {participantStatusText(lastSession.share.status)}
              </small>
            </div>
            <span className="amount">{formatVnd(lastSession.share.share)}</span>
          </div>
        )}
        {debt && group.fundQr && (
          <Button full variant="primary" icon="qr" onClick={() => setShowingQr(true)}>
            Chuyển khoản vào Quỹ
          </Button>
        )}
      </div>
      <FundQrFullscreen open={showingQr} onClose={() => setShowingQr(false)} />
    </section>
  )
}

function isWeekend(date: string): boolean {
  const weekday = formatWeekday(date)
  return weekday === 'T7' || weekday === 'CN'
}
