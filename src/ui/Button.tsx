import type { ButtonHTMLAttributes, ChangeEvent, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

type ButtonVariant = 'default' | 'primary' | 'danger' | 'cancel' | 'dashed'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  /** Chiếm hết chiều ngang. */
  full?: boolean
  icon?: IconName
  /** Đang xử lý: hiện vòng quay và khoá nút. */
  busy?: boolean
}

/**
 * Nút chữ (có thể chỉ có icon, khi đó cần `aria-label`). `primary` cho thao tác chính của màn hình, `danger` cho xoá/đăng xuất, `cancel` cho nút Huỷ
 * (chữ đỏ trên nền nhạt, để nhận ra ngay là thao tác bỏ đi).
 */
export function Button({
  variant = 'default',
  size = 'md',
  full,
  icon,
  busy,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  // Chỉ có icon (không có chữ): nút vuông, tên cho trình đọc màn hình lấy từ `aria-label`.
  const iconOnly = icon && (children === undefined || children === null || children === false)
  const classes = ['btn', variant !== 'default' && variant, size === 'sm' && 'sm', full && 'full', iconOnly && 'icon-only', className]
  return (
    <button type={type} className={classes.filter(Boolean).join(' ')} disabled={disabled || busy} {...rest}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  )
}

export interface FileButtonProps {
  variant?: ButtonVariant
  size?: 'md' | 'sm'
  full?: boolean
  icon?: IconName
  /** Đang xử lý file vừa chọn: hiện vòng quay và khoá nút. */
  busy?: boolean
  /** Loại file nhận, ví dụ `image/*`. */
  accept?: string
  className?: string
  /** Gọi với file vừa chọn. Chọn lại đúng file đó lần nữa vẫn gọi. */
  onFile: (file: File) => void
  children: ReactNode
}

/**
 * Nút mở hộp chọn file, trông như `Button`: `<label>` bọc ô `<input type="file">` ẩn, nên chữ trên nút
 * cũng là nhãn của ô chọn file.
 */
export function FileButton({ variant = 'default', size = 'md', full, icon, busy, accept, className, onFile, children }: FileButtonProps) {
  const classes = ['btn', 'file-button', variant !== 'default' && variant, size === 'sm' && 'sm', full && 'full', busy && 'busy', className]
  function change(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }
  return (
    <label className={classes.filter(Boolean).join(' ')}>
      {busy ? <span className="spinner" aria-hidden="true" /> : icon && <Icon name={icon} />}
      {children}
      <input type="file" accept={accept} disabled={busy} onChange={change} />
    </label>
  )
}

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  /** Nhãn cho trình đọc màn hình (bắt buộc vì nút không có chữ). */
  label: string
  /** `danger`: biểu tượng màu đỏ, cho thao tác xoá/bỏ. */
  tone?: 'danger'
}

/** Nút chỉ có biểu tượng, vùng bấm 44×44. */
export function IconButton({ icon, label, tone, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button type={type} className={['icon-button', tone, className].filter(Boolean).join(' ')} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  )
}

/** Nút trông như liên kết, dùng cho thao tác phụ. */
export function LinkButton({ className, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={['link-button', className].filter(Boolean).join(' ')} {...rest} />
}

/** Vòng quay đang tải. */
export function Spinner({ large, label }: { large?: boolean; label?: string }) {
  return <span className={large ? 'spinner lg' : 'spinner'} role={label ? 'status' : undefined} aria-label={label} />
}

/** Nhãn nhỏ (Cố định, Khách, Chưa chốt cầu...). */
export function Tag({ tone = 'neutral', children }: { tone?: 'member' | 'guest' | 'good' | 'warn' | 'neutral'; children: ReactNode }) {
  return <span className={`tag ${tone}`}>{children}</span>
}

/** Công tắc bật/tắt (đã trả, nhập số cầu...). Có `aria-pressed` để trình đọc màn hình đọc được trạng thái. */
export function Toggle({
  pressed,
  onChange,
  label,
  disabled,
}: {
  pressed: boolean
  onChange: (pressed: boolean) => void
  /** Nhãn cho trình đọc màn hình (bắt buộc vì nút không có chữ). */
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className="toggle"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
    />
  )
}
