import { useState, type FormEvent } from 'react'
import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { cashCountAdjustment, type Vnd } from '../../domain'
import { Button, Dock, MoneyField, Screen, SectionTitle, TextField, TopBar, formatDate, formatSignedVnd, formatVnd, useToast } from '../../ui'
import { cashDifferenceText } from './fundText'
import { useFundWrites } from './fundWrites'

/**
 * Kiểm quỹ (user stories 64–67): nhập tiền mặt đếm được hôm nay, xem trước chênh lệch với Số dư,
 * lưu thành một Điều chỉnh (dương là thừa, âm là thiếu). Khớp sổ thì không ghi gì. Dưới cùng là các
 * Điều chỉnh đã ghi; bấm vào để xem và xoá.
 */
export function CashCountScreen() {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const writes = useFundWrites()
  const toast = useToast()
  const [counted, setCounted] = useState<Vnd | null>(null)
  const [note, setNote] = useState('')
  const [showErrors, setShowErrors] = useState(false)

  // Chênh lệch do domain tính: tiền mặt đếm được − Số dư đến hết hôm nay.
  const difference = counted === null ? null : cashCountAdjustment(data, today, counted)
  const adjustments = [...data.adjustments].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt,
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    if (counted === null || difference === null) {
      setShowErrors(true)
      return
    }
    if (difference === 0) {
      toast('Khớp sổ, không cần ghi Điều chỉnh')
    } else {
      writes.createAdjustment({
        date: today,
        amount: difference,
        note: note.trim() || `Kiểm quỹ: đếm được ${formatVnd(counted)}`,
      })
      toast(`Đã ghi Điều chỉnh ${formatSignedVnd(difference)}`)
    }
    navigate(paths.group(group.id), { replace: true })
  }

  return (
    <Screen withDock>
      <TopBar title="Kiểm quỹ" backTo={paths.features(group.id)} />
      <form id="cash-count-form" className="pad" onSubmit={submit} noValidate>
        <p>
          Sổ đang ghi <b className="amount" data-testid="book-balance">{formatVnd(ledger.fund.balance)}</b>. Đếm tiền mặt rồi
          nhập số thực tế; phần chênh lệch được ghi thành một Điều chỉnh.
        </p>
        <MoneyField
          label="Tiền mặt đếm được"
          value={counted}
          onChange={setCounted}
          error={showErrors && counted === null ? 'Nhập số tiền mặt đếm được.' : undefined}
        />
        {difference !== null && (
          <p className={difference === 0 ? 'note' : 'warning'} role="status" data-testid="cash-difference">
            <span>
              {cashDifferenceText(difference)}
              {difference !== 0 && ` · Sẽ ghi Điều chỉnh ${formatSignedVnd(difference)}`}
            </span>
          </p>
        )}
        {difference !== null && difference !== 0 && (
          <TextField label="Ghi chú" placeholder="Không bắt buộc" value={note} onChange={setNote} />
        )}

        {adjustments.length > 0 && (
          <>
            <SectionTitle>Điều chỉnh đã ghi</SectionTitle>
            <div role="list" aria-label="Điều chỉnh đã ghi">
              {adjustments.map((a) => (
                <div role="listitem" key={a.id} className="list-row row-link">
                  <button type="button" className="row-button" onClick={() => navigate(paths.adjustment(group.id, a.id))}>
                    <b>Điều chỉnh {formatDate(a.date)}</b>
                    {a.note && <small>{a.note}</small>}
                  </button>
                  <span className={a.amount > 0 ? 'amount in' : 'amount out'}>{formatSignedVnd(a.amount)}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </form>
      <Dock>
        <Button type="submit" form="cash-count-form" variant="primary" full>
          {difference === 0 ? 'Xong (khớp sổ)' : 'Ghi Điều chỉnh'}
        </Button>
      </Dock>
    </Screen>
  )
}
