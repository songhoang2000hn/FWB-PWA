import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import type { LedgerEntry } from '../../domain'
import { Icon, formatDayMonth, formatSignedVnd, formatVnd, type IconName } from '../../ui'
import { ledgerEntryDetail, ledgerEntryPath, ledgerEntryTitle } from './fundText'

/** Biểu tượng của từng loại dòng sổ. */
const KIND_ICON: Record<LedgerEntry['kind'], IconName> = {
  monthlyFee: 'monthlyFees',
  guestShare: 'users',
  personalCostReimbursement: 'cash',
  sessionExpense: 'sessions',
  shuttlePurchase: 'inbox',
  otherTransaction: 'swap',
  adjustment: 'check',
}

/**
 * Một dòng sổ của Quỹ: tên, ngày, chi tiết, số tiền có dấu và (tuỳ chọn) Số dư sau dòng đó.
 * Bấm vào là đến bản ghi gốc (user story 70).
 */
export function LedgerRow({ entry, showBalance = true }: { entry: LedgerEntry; showBalance?: boolean }) {
  const { group, data } = useCurrentGroup()
  const [, navigate] = useLocation()
  const title = ledgerEntryTitle(entry, data)
  const detail = ledgerEntryDetail(entry, data)
  return (
    <div role="listitem" aria-label={title} className="list-row row-link history-row">
      <span className={entry.amount > 0 ? 'kind-icon in' : 'kind-icon out'} aria-hidden="true">
        <Icon name={KIND_ICON[entry.kind]} />
      </span>
      <button type="button" className="row-button" onClick={() => navigate(ledgerEntryPath(group.id, entry))}>
        <b>{title}</b>
        <small>{[formatDayMonth(entry.date), detail].filter(Boolean).join(' · ')}</small>
        {showBalance && <small data-testid="balance-after">Số dư sau: {formatVnd(entry.balanceAfter)}</small>}
      </button>
      <span className={entry.amount > 0 ? 'amount in' : 'amount out'}>{formatSignedVnd(entry.amount)}</span>
    </div>
  )
}
