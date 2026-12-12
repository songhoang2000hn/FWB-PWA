import { useState, type FormEvent } from 'react'
import type { Opening, Vnd } from '../domain'
import { Button, DateField, Dock, MoneyField, NumberStepperField, SectionTitle, TextField } from '../ui'
import { FundQrField } from './fundQr'

export interface GroupFormValues {
  name: string
  opening: Opening
  /** QR Quỹ (chuỗi thanh toán); không có là Nhóm chưa có QR Quỹ. */
  fundQr?: string
  /**
   * Chỉ khi tạo Nhóm: tên của Thủ quỹ trong Danh bạ (Người chơi Liên kết với Tài khoản của mình). Có trong
   * `initial` thì form hiện ô "Tên của bạn trong Danh bạ" (bắt buộc).
   */
  myPlayerName?: string
}

interface Draft {
  name: string
  myPlayerName: string | undefined
  date: string
  balance: Vnd | null
  shuttleCount: number
  shuttleValue: Vnd | null
  fundQr: string | undefined
}

type Errors = Partial<Record<keyof Draft, string>>

function validate(draft: Draft): Errors {
  const errors: Errors = {}
  if (!draft.name.trim()) errors.name = 'Nhập tên Nhóm.'
  if (draft.myPlayerName !== undefined && !draft.myPlayerName.trim()) errors.myPlayerName = 'Nhập tên của bạn.'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) errors.date = 'Chọn ngày Mở sổ.'
  if (draft.balance === null) errors.balance = 'Nhập Số dư mở sổ (0 nếu Quỹ chưa có tiền).'
  if (draft.shuttleCount > 0 && draft.shuttleValue === null) errors.shuttleValue = 'Nhập tổng giá trị số cầu đang có.'
  if (draft.shuttleCount === 0 && (draft.shuttleValue ?? 0) > 0) errors.shuttleValue = 'Kho cầu trống thì tổng giá trị là 0đ.'
  return errors
}

export interface GroupFormProps {
  initial: GroupFormValues
  submitLabel: string
  /** Đang lưu: khoá nút gửi. */
  submitting?: boolean
  onSubmit: (values: GroupFormValues) => void
}

/**
 * Form tên Nhóm, QR Quỹ (không bắt buộc) và Mở sổ, dùng cho cả tạo Nhóm và sửa Nhóm. Khi tạo Nhóm có thêm
 * tên của Thủ quỹ trong Danh bạ (`initial.myPlayerName`).
 */
export function GroupForm({ initial, submitLabel, submitting, onSubmit }: GroupFormProps) {
  const [draft, setDraft] = useState<Draft>({
    name: initial.name,
    myPlayerName: initial.myPlayerName,
    ...initial.opening,
    fundQr: initial.fundQr,
  })
  const [showErrors, setShowErrors] = useState(false)
  const errors = showErrors ? validate(draft) : {}
  const set = <K extends keyof Draft>(key: K) => (value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  function submit(event: FormEvent) {
    event.preventDefault()
    if (Object.keys(validate(draft)).length > 0) {
      setShowErrors(true)
      return
    }
    onSubmit({
      name: draft.name.trim(),
      opening: {
        date: draft.date,
        balance: draft.balance ?? 0,
        shuttleCount: draft.shuttleCount,
        shuttleValue: draft.shuttleCount > 0 ? (draft.shuttleValue ?? 0) : 0,
      },
      fundQr: draft.fundQr,
      myPlayerName: draft.myPlayerName?.trim().replace(/\s+/g, ' '),
    })
  }

  return (
    <form className="pad" onSubmit={submit} noValidate>
      <TextField
        label="Tên Nhóm"
        placeholder="Ví dụ: Cầu lông tối thứ Ba"
        value={draft.name}
        onChange={set('name')}
        error={errors.name}
        autoComplete="off"
        maxLength={80}
      />
      {draft.myPlayerName !== undefined && (
        <TextField
          label="Tên của bạn trong Danh bạ"
          hint="Bạn được thêm vào Danh bạ (là Khách) và Liên kết với tài khoản này."
          value={draft.myPlayerName}
          onChange={set('myPlayerName')}
          error={errors.myPlayerName}
          autoComplete="off"
          maxLength={80}
        />
      )}
      <SectionTitle>QR Quỹ</SectionTitle>
      <FundQrField value={draft.fundQr} onChange={set('fundQr')} />
      <SectionTitle>Mở sổ</SectionTitle>
      <p className="note">Số liệu tại thời điểm bắt đầu ghi chép. Không tính là thu hay chi.</p>
      <DateField label="Ngày Mở sổ" value={draft.date} onChange={set('date')} error={errors.date} required />
      <MoneyField
        label="Số dư mở sổ"
        hint="Tiền mặt đang có trong Quỹ."
        value={draft.balance}
        onChange={set('balance')}
        error={errors.balance}
      />
      <NumberStepperField label="Số quả cầu đang có" unit="quả" value={draft.shuttleCount} onChange={set('shuttleCount')} />
      <MoneyField
        label="Tổng giá trị số cầu đó"
        hint="Số tiền đã trả cho số cầu đang có, để tính Giá bình quân."
        value={draft.shuttleValue}
        onChange={set('shuttleValue')}
        error={errors.shuttleValue}
      />
      <Dock>
        <Button type="submit" variant="primary" full busy={submitting}>
          {submitLabel}
        </Button>
      </Dock>
    </form>
  )
}
