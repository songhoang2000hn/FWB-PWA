import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import type { DebtItem, IsoDate, PlayerDebt } from '../../domain'
import {
  Button,
  DateField,
  MoreLoader,
  Screen,
  Sheet,
  TopBar,
  formatVnd,
  useToast,
  Initials,
  Empty,
  useIncrementalList,
} from '../../ui'
import { playerName } from '../fund'
import { debtItemText } from '../roster'
import { useCollectDebts } from './debtWrites'

/** Việc sẽ làm khi thu một khoản Công nợ, theo GLOSSARY. */
function collectActionText(item: DebtItem): string {
  if (item.kind === 'monthlyFee') return 'đánh dấu đã đóng'
  if (item.kind === 'guestShare') return 'đánh dấu đã trả'
  return 'đánh dấu đã hoàn lại'
}

function itemPath(groupId: string, item: DebtItem): string {
  return item.kind === 'monthlyFee' ? paths.monthlyFees(groupId, item.month) : paths.session(groupId, item.sessionId)
}

function itemKey(item: DebtItem): string {
  return item.kind === 'monthlyFee' ? `fee/${item.month}` : `${item.kind}/${item.sessionId}`
}

/**
 * Công nợ theo Người chơi (user stories 71–73): tổng Công nợ, từng người với chi tiết từng khoản
 * (Phí tháng tháng nào, Phần chia hay Chi phí riêng của Buổi chơi nào); thu từng khoản hoặc thu hết
 * nợ của một người (có xác nhận, liệt kê các khoản sẽ được đánh dấu).
 */
export function DebtsScreen() {
  const { group, data, ledger, today } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const collect = useCollectDebts()
  const toast = useToast()
  const [collectingAllOf, setCollectingAllOf] = useState<string | null>(null)
  const debts = ledger.debts
  const list = useIncrementalList(debts)
  const total = debts.reduce((sum, d) => sum + d.total, 0)
  const collectingDebt = collectingAllOf ? debts.find((d) => d.playerId === collectingAllOf) : undefined

  function collectOne(item: DebtItem) {
    collect([item], today)
    toast(`Đã thu ${formatVnd(item.amount)} của ${playerName(data, item.playerId)}`)
  }

  return (
    <Screen>
      <TopBar title="Công nợ" backTo={paths.features(group.id)} />
      <section className="hero" aria-label="Tổng Công nợ">
        <div className="label">Tổng Công nợ</div>
        <div className="figure" data-testid="debts-total">
          {formatVnd(total)}
        </div>
        <div className="label" data-testid="debtor-count">
          {debts.length === 0 ? 'Không ai nợ Quỹ' : `${debts.length} người đang nợ`}
        </div>
      </section>
      <div className="pad">
        <p className="note">
          Tính đến hôm nay: Phí tháng đến hết tháng này, và các Buổi chơi đã Chốt cầu. Buổi chơi Chưa chốt cầu chưa sinh
          Công nợ.
        </p>
        {list.shown.map((debt) => (
          <section key={debt.playerId} className="card" aria-label={`Công nợ của ${playerName(data, debt.playerId)}`}>
            <div className="list-row row-link" style={{ paddingTop: 0 }}>
              <Initials name={playerName(data, debt.playerId)} />
              <button
                type="button"
                className="row-button"
                onClick={() => navigate(paths.player(group.id, debt.playerId))}
              >
                <b>{playerName(data, debt.playerId)}</b>
                <small>{debt.items.length} khoản</small>
              </button>
              <b className="amount owed" data-testid="player-debt-total">
                {formatVnd(debt.total)}
              </b>
            </div>
            <div role="list" aria-label={`Các khoản nợ của ${playerName(data, debt.playerId)}`}>
              {debt.items.map((item) => (
                <div role="listitem" key={itemKey(item)} aria-label={debtItemText(item, ledger.sessions)} className="list-row row-link">
                  <button type="button" className="row-button" onClick={() => navigate(itemPath(group.id, item))}>
                    {debtItemText(item, ledger.sessions)}
                    <small>{formatVnd(item.amount)}</small>
                  </button>
                  {canWrite && (
                    <Button size="sm" onClick={() => collectOne(item)}>
                      Đã thu
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {canWrite && (
              <Button full variant="primary" onClick={() => setCollectingAllOf(debt.playerId)}>
                Thu hết {formatVnd(debt.total)}
              </Button>
            )}
          </section>
        ))}
        {list.loader && <MoreLoader {...list.loader} />}
        {debts.length === 0 && <Empty>Không ai nợ Quỹ.</Empty>}
      </div>

      {collectingDebt && (
        <CollectAllSheet
          key={collectingDebt.playerId}
          debt={collectingDebt}
          name={playerName(data, collectingDebt.playerId)}
          today={today}
          onConfirm={(paidOn) => {
            collect(collectingDebt.items, paidOn)
            toast(`Đã thu hết ${formatVnd(collectingDebt.total)} của ${playerName(data, collectingDebt.playerId)}`)
            setCollectingAllOf(null)
          }}
          onCancel={() => setCollectingAllOf(null)}
        />
      )}
    </Screen>
  )
}

/** Xác nhận thu hết nợ của một người: liệt kê từng khoản sẽ được đánh dấu; chọn ngày đóng Phí tháng. */
function CollectAllSheet({
  debt,
  name,
  today,
  onConfirm,
  onCancel,
}: {
  debt: PlayerDebt
  name: string
  today: IsoDate
  onConfirm: (paidOn: IsoDate) => void
  onCancel: () => void
}) {
  const { ledger } = useCurrentGroup()
  const [paidOn, setPaidOn] = useState<IsoDate>(today)
  const hasMonthlyFee = debt.items.some((item) => item.kind === 'monthlyFee')
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(paidOn)
  return (
    <Sheet
      open
      title={`Thu hết nợ của ${name}?`}
      onClose={onCancel}
      footer={
        <>
          <Button variant="cancel" onClick={onCancel}>
            Huỷ
          </Button>
          <Button variant="primary" disabled={!validDate} onClick={() => onConfirm(paidOn)}>
            Đã thu {formatVnd(debt.total)}
          </Button>
        </>
      }
    >
      <p>Các khoản sau sẽ được đánh dấu là đã thu:</p>
      <ul aria-label="Các khoản sẽ được đánh dấu" style={{ paddingLeft: 20 }}>
        {debt.items.map((item) => (
          <li key={itemKey(item)}>
            {debtItemText(item, ledger.sessions)}: {formatVnd(item.amount)} ({collectActionText(item)})
          </li>
        ))}
      </ul>
      {hasMonthlyFee && (
        <DateField
          label="Ngày đóng Phí tháng"
          value={paidOn}
          onChange={setPaidOn}
          hint="Phần chia và Chi phí riêng ghi theo ngày Buổi chơi."
          error={validDate ? undefined : 'Chọn ngày đóng.'}
        />
      )}
    </Sheet>
  )
}
