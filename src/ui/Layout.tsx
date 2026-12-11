import type { ReactNode } from 'react'
import { useLocation } from 'wouter'
import { IconButton } from './Button'
import { Icon, type IconName } from './Icon'

/**
 * Khung một màn hình: cột điện thoại, chừa chỗ cho thanh tab (`withTabs`) hoặc thanh thao tác
 * dưới (`withDock`) để nội dung cuối trang không bị che.
 */
export function Screen({ withTabs, withDock, children }: { withTabs?: boolean; withDock?: boolean; children: ReactNode }) {
  const classes = ['screen', withTabs && 'with-tabs', withDock && 'with-dock']
  return <div className={classes.filter(Boolean).join(' ')}>{children}</div>
}

export interface TopBarProps {
  title: ReactNode
  /** Đường dẫn khi bấm quay lại; có thì hiện nút quay lại. */
  backTo?: string
  /** Thay cho `backTo` khi cần tự xử lý (ví dụ đóng form có thay đổi). */
  onBack?: () => void
  /** Nút bên phải tiêu đề. */
  actions?: ReactNode
}

/** Header dính trên cùng, tiêu đề là `<h1>` của màn hình. */
export function TopBar({ title, backTo, onBack, actions }: TopBarProps) {
  const [, navigate] = useLocation()
  const back = onBack ?? (backTo !== undefined ? () => navigate(backTo) : undefined)
  return (
    <header className={back ? 'topbar has-back' : 'topbar'}>
      {back && <IconButton icon="back" label="Quay lại" onClick={back} />}
      <h1>{title}</h1>
      {actions}
    </header>
  )
}

/** Thanh thao tác chính ghim ở đáy (trên thanh tab khi `aboveTabs`). */
export function Dock({ aboveTabs, children }: { aboveTabs?: boolean; children: ReactNode }) {
  return (
    <div className={aboveTabs ? 'dock above-tabs' : 'dock'}>
      <div>{children}</div>
    </div>
  )
}

/** Tiêu đề một phần trong trang. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>
}

/** Chỗ trống cho nội dung chưa làm. */
export function Placeholder({ children }: { children: ReactNode }) {
  return <p className="placeholder">{children}</p>
}

/** Một dòng trong danh sách: phần chữ co giãn ở giữa, phần phụ (số tiền, nút) ở bên phải. */
export function ListRow({ title, subtitle, trailing }: { title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode }) {
  return (
    <div className="list-row">
      <div className="grow">
        {title}
        {subtitle && <small>{subtitle}</small>}
      </div>
      {trailing}
    </div>
  )
}

export interface OptionRowProps {
  title: ReactNode
  subtitle?: ReactNode
  icon?: IconName
  /** Mặc định là mũi tên sang phải. */
  trailing?: ReactNode
  danger?: boolean
  disabled?: boolean
  onClick?: () => void
}

/** Dòng bấm được (mục menu, chọn Nhóm). */
export function OptionRow({ title, subtitle, icon, trailing, danger, disabled, onClick }: OptionRowProps) {
  return (
    <button type="button" className={danger ? 'option-row danger' : 'option-row'} disabled={disabled} onClick={onClick}>
      {icon && (
        <span className={danger ? 'option-icon danger' : 'option-icon'}>
          <Icon name={icon} />
        </span>
      )}
      <span className="grow">
        <b>{title}</b>
        {subtitle && <small className="sub">{subtitle}</small>}
      </span>
      {trailing === undefined ? <Icon name="chevron" /> : trailing}
    </button>
  )
}

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
}

/** Nhóm nút chọn một trong vài giá trị. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
