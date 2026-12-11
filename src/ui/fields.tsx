import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { nextMonth, previousMonth, type IsoDate, type Vnd, type YearMonth } from '../domain'
import { Icon } from './Icon'
import { appendThousand, formatDate, formatMonth, formatNumber, parseMoneyInput } from './format'

interface FieldShellProps {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
}

/** Khung chung của một ô nhập: nhãn, ô, gợi ý, lỗi. */
function Field({ id, label, hint, error, children }: FieldShellProps & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="error-text" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}
    </div>
  )
}

function describedBy(id: string, { hint, error }: Pick<FieldShellProps, 'hint' | 'error'>) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined
}

export interface TextFieldProps
  extends FieldShellProps,
    Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: string
  onChange: (value: string) => void
}

/** Ô nhập chữ có nhãn. */
export function TextField({ label, hint, error, value, onChange, id: givenId, ...rest }: TextFieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input
        id={id}
        className="input"
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, { hint, error })}
        {...rest}
      />
    </Field>
  )
}

export interface DateFieldProps extends FieldShellProps {
  value: IsoDate
  onChange: (value: IsoDate) => void
  id?: string
  required?: boolean
}

/**
 * Ô chọn ngày (`YYYY-MM-DD`), dùng bộ chọn ngày của điện thoại. Ngày hiện ra theo một kiểu `dd/mm/yyyy`
 * trên mọi máy: ô `<input type="date">` thật nằm trong suốt phủ lên trên, vì iOS vẽ ô ngày theo kiểu
 * riêng (chữ "ngày 11 thg 12, 2026", không giãn hết chiều ngang).
 */
export function DateField({ label, hint, error, value, onChange, id: givenId, required }: DateFieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className={error ? 'date-input invalid' : 'date-input'}>
        <span className={value ? 'date-text' : 'date-text empty'} aria-hidden="true">
          {value ? formatDate(value) : 'Chọn ngày'}
        </span>
        <Icon name="calendar" />
        <input
          id={id}
          type="date"
          value={value}
          required={required}
          onChange={(event) => onChange(event.target.value)}
          onClick={(event) => openPicker(event.currentTarget)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { hint, error })}
        />
      </div>
    </Field>
  )
}

/** Mở bộ chọn ngày khi bấm vào bất kỳ đâu trên ô (trình duyệt máy tính chỉ mở khi bấm biểu tượng lịch). */
function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker()
  } catch {
    // Trình duyệt không cho mở (không hỗ trợ, hoặc đang mở rồi): giữ hành vi mặc định.
  }
}

export interface MoneyInputProps {
  /** Số tiền nguyên VND; `null` khi ô trống. */
  value: Vnd | null
  onChange: (value: Vnd | null) => void
  id?: string
  /** Nhãn cho trình đọc màn hình khi ô không nằm trong `MoneyField`. */
  ariaLabel?: string
  invalid?: boolean
  describedBy?: string
}

/**
 * Ô nhập tiền: tự chấm hàng nghìn khi gõ (`120.000`), có đuôi `đ`.
 * Gõ nhanh nghìn đồng: bấm nút `000` (hoặc gõ chữ `k`) để nhân số đang có với 1.000, ví dụ `120` → `120.000`.
 */
export function MoneyInput({ value, onChange, id, ariaLabel, invalid, describedBy }: MoneyInputProps) {
  return (
    <div className="money-input">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="0"
        aria-label={ariaLabel}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        value={value === null ? '' : formatNumber(value)}
        onChange={(event) => onChange(parseMoneyInput(event.target.value))}
      />
      <span className="unit" aria-hidden="true">
        đ
      </span>
      <button
        type="button"
        className="thousand"
        aria-label="Nhân 1.000 (gõ nhanh nghìn đồng)"
        disabled={!value}
        onClick={() => onChange(appendThousand(value))}
      >
        000
      </button>
    </div>
  )
}

export interface MoneyFieldProps extends FieldShellProps, Omit<MoneyInputProps, 'ariaLabel' | 'invalid' | 'describedBy'> {}

/** Ô nhập tiền có nhãn. */
export function MoneyField({ label, hint, error, id: givenId, ...rest }: MoneyFieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <MoneyInput id={id} invalid={!!error} describedBy={describedBy(id, { hint, error })} {...rest} />
    </Field>
  )
}

export interface NumberStepperFieldProps extends FieldShellProps {
  /** Số nguyên không âm. */
  value: number
  onChange: (value: number) => void
  id?: string
  step?: number
  /** Đơn vị đọc cho nút bớt/thêm, ví dụ "quả". */
  unit?: string
}

/** Ô nhập số nguyên không âm có nút − / +, gõ trực tiếp được. */
export function NumberStepperField({ label, hint, error, value, onChange, id: givenId, step = 1, unit }: NumberStepperFieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  const suffix = unit ? ` ${step} ${unit}` : ''
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="stepper">
        <button type="button" aria-label={`Bớt${suffix}`} onClick={() => onChange(Math.max(0, value - step))}>
          −
        </button>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={String(value)}
          onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '').slice(0, 6) || 0))}
          aria-describedby={describedBy(id, { hint, error })}
        />
        <button type="button" aria-label={`Thêm${suffix}`} onClick={() => onChange(value + step)}>
          +
        </button>
      </div>
    </Field>
  )
}

export interface MonthFieldProps extends FieldShellProps {
  value: YearMonth
  onChange: (value: YearMonth) => void
  id?: string
  /** Tháng sớm nhất chọn được. */
  min?: YearMonth
  /** Tháng muộn nhất chọn được. */
  max?: YearMonth
}

/** Chọn tháng bằng nút ‹ / › (bấm được bằng một tay, chạy trên mọi trình duyệt). */
export function MonthField({ label, hint, error, value, onChange, id: givenId, min, max }: MonthFieldProps) {
  const autoId = useId()
  const id = givenId ?? autoId
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className="stepper month" aria-invalid={error ? true : undefined}>
        <button type="button" aria-label="Tháng trước" disabled={min !== undefined && value <= min} onClick={() => onChange(previousMonth(value))}>
          ‹
        </button>
        <output id={id} aria-live="polite" aria-describedby={describedBy(id, { hint, error })}>
          {formatMonth(value)}
        </output>
        <button type="button" aria-label="Tháng sau" disabled={max !== undefined && value >= max} onClick={() => onChange(nextMonth(value))}>
          ›
        </button>
      </div>
    </Field>
  )
}

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  /** Nhãn cho trình đọc màn hình. */
  label: string
  placeholder?: string
  autoFocus?: boolean
}

/** Ô tìm kiếm có biểu tượng kính lúp (tìm trong Danh bạ...). */
export function SearchInput({ value, onChange, label, placeholder, autoFocus }: SearchInputProps) {
  return (
    <div className="search-input">
      <Icon name="search" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        autoComplete="off"
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
