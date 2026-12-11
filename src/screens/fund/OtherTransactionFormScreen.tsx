import { useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import type { IsoDate, OtherTransaction, Vnd } from '../../domain'
import {
  Button,
  ConfirmDelete,
  ConfirmSheet,
  DateField,
  Dock,
  MoneyField,
  OptionRow,
  Screen,
  Segmented,
  TextField,
  TopBar,
  formatDate,
  formatDayMonth,
  formatSignedVnd,
  useToast,
} from '../../ui'
import { useFundWrites, type OtherTransactionInput } from './fundWrites'

type Direction = OtherTransaction['direction']

interface Draft {
  direction: Direction
  date: IsoDate
  description: string
  amount: Vnd | null
}

const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: 'expense', label: 'Chi' },
  { value: 'income', label: 'Thu' },
]

/** Ghi Giao dịch khác mới (`/other-transactions/new`) hoặc sửa / xoá một Giao dịch khác. */
export function OtherTransactionFormScreen() {
  const { transactionId } = useParams<{ transactionId?: string }>()
  const { group, data } = useCurrentGroup()
  if (transactionId === undefined) return <OtherTransactionForm key="new" />
  const transaction = data.otherTransactions.find((t) => t.id === transactionId)
  if (!transaction) {
    return (
      <Screen>
        <TopBar title="Giao dịch khác" backTo={paths.otherTransactions(group.id)} />
        <p className="empty">Không tìm thấy Giao dịch khác này. Có thể đã bị xoá.</p>
      </Screen>
    )
  }
  return <OtherTransactionForm key={transaction.id} transaction={transaction} />
}

function OtherTransactionForm({ transaction }: { transaction?: OtherTransaction }) {
  const { group, data, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const writes = useFundWrites()
  const toast = useToast()
  const [initial] = useState<Draft>(() =>
    transaction
      ? { direction: transaction.direction, date: transaction.date, description: transaction.description, amount: transaction.amount }
      : { direction: 'expense', date: today, description: '', amount: null },
  )
  const [draft, setDraft] = useState(initial)
  const [showErrors, setShowErrors] = useState(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const back = paths.otherTransactions(group.id)

  const errors = {
    date: !draft.date
      ? 'Chọn ngày.'
      : draft.date > today
        ? 'Chưa ghi được Giao dịch khác cho ngày sau hôm nay.'
        : draft.date < data.opening.date
        ? `Ngày không được trước ngày Mở sổ (${formatDate(data.opening.date)}).`
        : undefined,
    description: draft.description.trim() ? undefined : 'Nhập mô tả, ví dụ "Mua lưới".',
    amount: !draft.amount ? 'Nhập số tiền.' : undefined,
  }
  const hasErrors = Object.values(errors).some(Boolean)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  function update(patch: Partial<Draft>) {
    setDraft((d) => ({ ...d, ...patch }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (hasErrors) {
      setShowErrors(true)
      return
    }
    const input: OtherTransactionInput = {
      date: draft.date,
      direction: draft.direction,
      description: draft.description.trim(),
      amount: draft.amount!,
    }
    if (transaction) {
      writes.updateOtherTransaction(transaction.id, input)
      toast('Đã lưu Giao dịch khác')
    } else {
      writes.createOtherTransaction(input)
      toast(`Đã ghi ${draft.direction === 'income' ? 'khoản thu' : 'khoản chi'} ${input.description}`)
    }
    navigate(back, { replace: true })
  }

  const signed = (draft.amount ?? 0) * (draft.direction === 'income' ? 1 : -1)

  return (
    <Screen withDock>
      <TopBar
        title={transaction ? `Sửa Giao dịch khác ${formatDayMonth(transaction.date)}` : 'Ghi thu hoặc chi'}
        onBack={() => (dirty ? setConfirmingDiscard(true) : navigate(back))}
      />
      <form id="other-transaction-form" className="pad" onSubmit={submit} noValidate>
        <Segmented label="Thu hay chi" options={DIRECTIONS} value={draft.direction} onChange={(direction) => update({ direction })} />
        <DateField
          label="Ngày"
          value={draft.date}
          onChange={(date) => update({ date })}
          error={showErrors ? errors.date : undefined}
          required
        />
        <TextField
          label="Mô tả"
          placeholder="Ví dụ: Mua lưới"
          value={draft.description}
          onChange={(description) => update({ description })}
          error={showErrors ? errors.description : undefined}
        />
        <MoneyField
          label="Số tiền"
          value={draft.amount}
          onChange={(amount) => update({ amount })}
          error={showErrors ? errors.amount : undefined}
        />

        {transaction && (
          <div style={{ marginTop: 24 }}>
            <OptionRow icon="trash" title="Xoá Giao dịch khác" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
          </div>
        )}
      </form>

      <Dock>
        <div className="dock-info">
          <small>{draft.direction === 'income' ? 'Thu vào Quỹ' : 'Chi từ Quỹ'}</small>
          <span className={signed > 0 ? 'amount in' : 'amount'} data-testid="other-transaction-amount">
            {formatSignedVnd(signed)}
          </span>
        </div>
        <Button type="submit" form="other-transaction-form" variant="primary">
          Lưu
        </Button>
      </Dock>

      <ConfirmSheet
        open={confirmingDiscard}
        title="Bỏ thay đổi?"
        message="Những gì vừa nhập cho Giao dịch khác này sẽ không được lưu."
        confirmLabel="Bỏ thay đổi"
        onConfirm={() => navigate(back)}
        onCancel={() => setConfirmingDiscard(false)}
      />
      {transaction && (
        <ConfirmDelete
          open={confirmingDelete}
          what={`Giao dịch khác "${transaction.description}"`}
          consequence="Số dư sẽ được tính lại như chưa có khoản này."
          onConfirm={() => {
            navigate(back, { replace: true })
            writes.removeOtherTransaction(transaction.id)
            toast(`Đã xoá Giao dịch khác "${transaction.description}"`)
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </Screen>
  )
}
