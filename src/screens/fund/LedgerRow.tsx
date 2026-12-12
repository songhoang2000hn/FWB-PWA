import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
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

/** Loại dòng sổ mà bản ghi gốc là một form sửa (chỉ Thủ quỹ mở được). */
const FORM_KINDS: ReadonlySet<LedgerEntry['kind']> = new Set(['shuttlePurchase', 'otherTransaction', 'adjustment'])

/**
 * Một dòng sổ của Quỹ: tên, ngày, chi tiết, số tiền có dấu và (tuỳ chọn) Số dư sau dòng đó.
 * Bấm vào là đến bản ghi gốc (user story 70). Với Người xem, dòng có bản ghi gốc là form sửa (Lần nhập cầu, Giao
 * dịch khác, Điều chỉnh) không bấm được.
 */
export function LedgerRow({ entry, showBalance = true }: { entry: LedgerEntry; showBalance?: boolean }) {
  const { group, data } = useCurrentGroup()
  const [, navigate] = useLocation()
  const title = ledgerEntryTitle(entry, data)
  const detail = ledgerEntryDetail(entry, data)
  const canWrite = useCanWrite()
  const content = (
    <>
      <b>{title}</b>
      <small>{[formatDayMonth(entry.date), detail].filter(Boolean).join(' · ')}</small>
      {showBalance && <small data-testid="balance-after">Số dư sau: {formatVnd(entry.balanceAfter)}</small>}
    </>
  )
  if (!canWrite && FORM_KINDS.has(entry.kind)) {
    return (
      <div role="listitem" aria-label={title} className="list-row history-row">
        <span className={entry.amount > 0 ? 'kind-icon in' : 'kind-icon out'} aria-hidden="true">
          <Icon name={KIND_ICON[entry.kind]} />
        </span>
        <div className="grow">{content}</div>
        <span className={entry.amount > 0 ? 'amount in' : 'amount out'}>{formatSignedVnd(entry.amount)}</span>
      </div>
    )
  }
  return (
    <div role="listitem" aria-label={title} className="list-row row-link history-row">
      <span className={entry.amount > 0 ? 'kind-icon in' : 'kind-icon out'} aria-hidden="true">
        <Icon name={KIND_ICON[entry.kind]} />
      </span>
      <button type="button" className="row-button" onClick={() => navigate(ledgerEntryPath(group.id, entry))}>
        {content}
      </button>
      <span className={entry.amount > 0 ? 'amount in' : 'amount out'}>{formatSignedVnd(entry.amount)}</span>
    </div>
  )
}
