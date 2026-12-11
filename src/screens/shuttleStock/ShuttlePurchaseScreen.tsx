import { useMemo, useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { SHUTTLES_PER_TUBE, deriveLedger, type IsoDate, type ShuttlePurchase, type Vnd } from '../../domain'
import {
  IconButton,
  ConfirmDelete,
  ConfirmSheet,
  Button,
  DateField,
  Dock,
  LinkButton,
  ListRow,
  MoneyField,
  NumberStepperField,
  OptionRow,
  Screen,
  Toggle,
  TopBar,
  formatDate,
  formatDayMonth,
  formatNumber,
  formatVnd,
  useToast,
} from '../../ui'
import { lastTubePrice, loosePriceFromTube, totalFromPrices } from './purchasePrices'
import { useShuttlePurchaseWrites, type ShuttlePurchaseInput } from './purchaseWrites'
import { averageCostText } from './shuttleStockText'

interface PurchaseDraft {
  date: IsoDate
  tubes: number
  /** Đã bấm "+ Có mua thêm quả lẻ". */
  withLoose: boolean
  looseShuttles: number
  /** Giá 1 Ống cầu: chỉ để nhân ra Tổng tiền, không lưu. */
  tubePrice: Vnd | null
  /** Quả lẻ tính theo giá ống (giá 1 Ống cầu chia 12). */
  looseAtTubePrice: boolean
  loosePrice: Vnd | null
  /** Tổng tiền tự tính từ giá (`prices`) hay do Thủ quỹ tự gõ (`typed`). */
  amountSource: 'prices' | 'typed'
  typedAmount: Vnd | null
}

function newDraft(purchases: readonly ShuttlePurchase[], today: IsoDate): PurchaseDraft {
  return {
    date: today,
    tubes: 1,
    withLoose: false,
    looseShuttles: 0,
    tubePrice: lastTubePrice(purchases),
    looseAtTubePrice: true,
    loosePrice: null,
    amountSource: 'prices',
    typedAmount: null,
  }
}

function draftOf(purchase: ShuttlePurchase): PurchaseDraft {
  // Chỉ lưu Tổng tiền; Lần nhập cầu chỉ gồm Ống cầu thì suy lại giá 1 Ống cầu để sửa số ống cho tiện.
  const tubeOnly = purchase.looseShuttles === 0 && purchase.tubes > 0 && purchase.amount % purchase.tubes === 0
  return {
    date: purchase.date,
    tubes: purchase.tubes,
    withLoose: purchase.looseShuttles > 0,
    looseShuttles: purchase.looseShuttles,
    tubePrice: tubeOnly ? purchase.amount / purchase.tubes : null,
    looseAtTubePrice: true,
    loosePrice: null,
    amountSource: tubeOnly ? 'prices' : 'typed',
    typedAmount: purchase.amount,
  }
}

function suggestedAmount(draft: PurchaseDraft): Vnd | null {
  const looseShuttles = draft.withLoose ? draft.looseShuttles : 0
  return totalFromPrices({
    tubes: draft.tubes,
    looseShuttles,
    tubePrice: draft.tubePrice,
    loosePrice: draft.looseAtTubePrice ? null : draft.loosePrice,
  })
}

/** Tổng tiền sẽ lưu; `null` khi chưa có. */
function amountOf(draft: PurchaseDraft): Vnd | null {
  return draft.amountSource === 'typed' ? draft.typedAmount : suggestedAmount(draft)
}

function toInput(draft: PurchaseDraft): ShuttlePurchaseInput {
  return {
    date: draft.date,
    tubes: draft.tubes,
    looseShuttles: draft.withLoose ? draft.looseShuttles : 0,
    amount: amountOf(draft) ?? 0,
  }
}

/** Đổi giá thì Tổng tiền lại tự tính từ giá. */
const BY_PRICES = { amountSource: 'prices' } as const

/** Ghi Lần nhập cầu mới (`/shuttle-stock/purchases/new`) hoặc sửa / xoá một Lần nhập cầu. */
export function ShuttlePurchaseScreen() {
  const { purchaseId } = useParams<{ purchaseId?: string }>()
  const { group, data } = useCurrentGroup()
  if (purchaseId === undefined) return <PurchaseForm key="new" />
  const purchase = data.shuttlePurchases.find((p) => p.id === purchaseId)
  if (!purchase) {
    return (
      <Screen>
        <TopBar title="Lần nhập cầu" backTo={paths.shuttleStock(group.id)} />
        <p className="empty">Không tìm thấy Lần nhập cầu này. Có thể đã bị xoá.</p>
      </Screen>
    )
  }
  return <PurchaseForm key={purchase.id} purchase={purchase} />
}

function PurchaseForm({ purchase }: { purchase?: ShuttlePurchase }) {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const writes = useShuttlePurchaseWrites()
  const toast = useToast()
  const [initial] = useState(() => (purchase ? draftOf(purchase) : newDraft(data.shuttlePurchases, today)))
  const [draft, setDraft] = useState(initial)
  const [showErrors, setShowErrors] = useState(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const back = paths.shuttleStock(group.id)

  const suggested = suggestedAmount(draft)
  const amount = amountOf(draft)
  const input = useMemo(() => toInput(draft), [draft])
  const quantity = input.tubes * SHUTTLES_PER_TUBE + input.looseShuttles

  // Kho cầu và Giá bình quân (đến hôm nay) nếu lưu Lần nhập cầu này, tính bằng chính `deriveLedger`.
  const [draftId] = useState(() => purchase?.id ?? `draft-${crypto.randomUUID()}`)
  const [draftCreatedAt] = useState(() => purchase?.createdAt ?? Date.now())
  const after = useMemo(() => {
    const draftPurchase: ShuttlePurchase = { id: draftId, createdAt: draftCreatedAt, ...input }
    const shuttlePurchases = [...data.shuttlePurchases.filter((p) => p.id !== draftId), draftPurchase]
    return deriveLedger({ ...data, shuttlePurchases }, today).shuttleStock
  }, [data, draftId, draftCreatedAt, input, today])
  const before = ledger.shuttleStock

  const errors = {
    date: !draft.date
      ? 'Chọn ngày nhập cầu.'
      : draft.date > today
        ? 'Chưa ghi được Lần nhập cầu cho ngày sau hôm nay.'
        : draft.date < data.opening.date
          ? `Ngày nhập cầu không được trước ngày Mở sổ (${formatDate(data.opening.date)}).`
          : undefined,
    quantity: quantity === 0 ? 'Nhập số Ống cầu hoặc số quả lẻ.' : undefined,
    amount: amount === null ? 'Nhập Tổng tiền (hoặc giá 1 Ống cầu để tự tính).' : undefined,
  }
  const hasErrors = Object.values(errors).some(Boolean)
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial)

  function update(patch: Partial<PurchaseDraft>) {
    setDraft((d) => ({ ...d, ...patch }))
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (hasErrors) {
      setShowErrors(true)
      return
    }
    if (purchase) {
      writes.updatePurchase(purchase.id, input)
      toast('Đã lưu Lần nhập cầu')
    } else {
      writes.createPurchase(input)
      toast(`Đã nhập ${formatNumber(quantity)} quả`)
    }
    navigate(back, { replace: true })
  }

  const amountHint =
    suggested === null
      ? 'Số tiền Quỹ chi cho Lần nhập cầu này.'
      : draft.amountSource === 'prices'
        ? 'Tự tính từ giá. Sửa được nếu tổng thực trả khác.'
        : draft.typedAmount !== suggested && (
            <>
              Theo giá: {formatVnd(suggested)}.{' '}
              <LinkButton onClick={() => update(BY_PRICES)}>Dùng số này</LinkButton>
            </>
          )

  return (
    <Screen withDock>
      <TopBar
        title={purchase ? `Sửa Lần nhập cầu ${formatDayMonth(purchase.date)}` : 'Nhập cầu'}
        onBack={() => (dirty ? setConfirmingDiscard(true) : navigate(back))}
      />
      <form id="purchase-form" className="pad" onSubmit={submit} noValidate>
        <DateField
          label="Ngày"
          value={draft.date}
          onChange={(date) => update({ date })}
          error={showErrors ? errors.date : undefined}
          required
        />
        <NumberStepperField
          label="Số Ống cầu (12 quả)"
          unit="ống"
          value={draft.tubes}
          onChange={(tubes) => update({ tubes })}
          error={showErrors ? errors.quantity : undefined}
        />
        <MoneyField
          label="Giá 1 Ống cầu"
          hint="Không bắt buộc. Dùng để tự tính Tổng tiền."
          value={draft.tubePrice}
          onChange={(tubePrice) => update({ tubePrice, ...BY_PRICES })}
        />

        {draft.withLoose ? (
          <div className="card">
            <div className="list-row" style={{ padding: 0, border: 0 }}>
              <b className="grow">Quả lẻ</b>
              <IconButton
                icon="trash"
                tone="danger"
                label="Bỏ quả lẻ"
                onClick={() => update({ withLoose: false, looseShuttles: 0, loosePrice: null, looseAtTubePrice: true })}
              />
            </div>
            <NumberStepperField
              label="Số quả lẻ"
              unit="quả"
              value={draft.looseShuttles}
              onChange={(looseShuttles) => update({ looseShuttles })}
            />
            <div className="list-row" style={{ border: 0 }}>
              <div className="grow">
                Tính theo giá ống
                <small>{draft.tubePrice === null ? 'Nhập giá 1 Ống cầu ở trên' : `${formatVnd(loosePriceFromTube(draft.tubePrice))}/quả`}</small>
              </div>
              <Toggle
                label="Tính theo giá ống"
                pressed={draft.looseAtTubePrice}
                onChange={(looseAtTubePrice) =>
                  update({
                    looseAtTubePrice,
                    ...BY_PRICES,
                    loosePrice: looseAtTubePrice || draft.tubePrice === null ? draft.loosePrice : loosePriceFromTube(draft.tubePrice),
                  })
                }
              />
            </div>
            {!draft.looseAtTubePrice && (
              <MoneyField label="Giá 1 quả lẻ" value={draft.loosePrice} onChange={(loosePrice) => update({ loosePrice, ...BY_PRICES })} />
            )}
          </div>
        ) : (
          <LinkButton onClick={() => update({ withLoose: true, looseShuttles: 1 })}>+ Có mua thêm quả lẻ</LinkButton>
        )}

        <MoneyField
          label="Tổng tiền"
          hint={amountHint || undefined}
          value={amount}
          onChange={(typedAmount) => update({ amountSource: 'typed', typedAmount })}
          error={showErrors ? errors.amount : undefined}
        />

        <section aria-label="Kho cầu sau khi lưu" style={{ marginTop: 12 }}>
          <ListRow
            title="Kho cầu"
            trailing={
              <b className="amount" data-testid="stock-after">
                {formatNumber(before.count)} → {formatNumber(after.count)} quả
              </b>
            }
          />
          <ListRow
            title="Giá bình quân"
            trailing={
              <b className="amount" data-testid="average-cost-after">
                {averageCostText(after.averageCost)}
              </b>
            }
          />
        </section>

        {purchase && (
          <div style={{ marginTop: 24 }}>
            <OptionRow icon="trash" title="Xoá Lần nhập cầu" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
          </div>
        )}
      </form>

      <Dock>
        <div className="dock-info">
          <small>Chi từ Quỹ</small>
          <span className="amount" data-testid="purchase-amount">
            {formatVnd(amount ?? 0)}
          </span>
        </div>
        <Button type="submit" form="purchase-form" variant="primary">
          Lưu
        </Button>
      </Dock>

      <ConfirmSheet
        open={confirmingDiscard}
        title="Bỏ thay đổi?"
        message="Những gì vừa nhập cho Lần nhập cầu này sẽ không được lưu."
        confirmLabel="Bỏ thay đổi"
        onConfirm={() => navigate(back)}
        onCancel={() => setConfirmingDiscard(false)}
      />
      {purchase && (
        <ConfirmDelete
          open={confirmingDelete}
          what={`Lần nhập cầu ${formatDayMonth(purchase.date)}`}
          consequence="Số dư, Kho cầu và Giá bình quân sẽ được tính lại như chưa có Lần nhập cầu này."
          onConfirm={() => {
            navigate(back, { replace: true })
            writes.removePurchase(purchase.id)
            toast(`Đã xoá Lần nhập cầu ${formatDayMonth(purchase.date)}`)
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      )}
    </Screen>
  )
}
