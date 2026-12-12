import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './Button'
import { useGoBack } from './history'
import { Icon, type IconName } from './Icon'
import { useTopBarExtra } from './topBarExtra'

/**
 * Khung một màn hình: cột điện thoại, chừa chỗ cho thanh tab (`withTabs`) và thanh thao tác dưới
 * (`Dock`, theo chiều cao thật của nó) để nội dung cuối trang không bị che. `withDock` cho trang
 * không có thanh tab nhưng có Dock.
 */
export function Screen({ withTabs, withDock, children }: { withTabs?: boolean; withDock?: boolean; children: ReactNode }) {
  const classes = ['screen', withTabs && 'with-tabs', withDock && 'with-dock']
  return <div className={classes.filter(Boolean).join(' ')}>{children}</div>
}

export interface TopBarProps {
  title: ReactNode
  /**
   * Có thì hiện nút quay lại: về trang trước trong app, hoặc tới đường dẫn này khi không có trang trước
   * (mở thẳng trang bằng link, tải lại).
   */
  backTo?: string
  /** Thay cho `backTo` khi cần tự xử lý (ví dụ đóng form có thay đổi). */
  onBack?: () => void
  /** Nút bên phải tiêu đề. */
  actions?: ReactNode
}

/** Header dính trên cùng, tiêu đề là `<h1>` của màn hình. Cuối header là `TopBarExtraContext` (chuông Thông báo). */
export function TopBar({ title, backTo, onBack, actions }: TopBarProps) {
  const goBack = useGoBack()
  const extra = useTopBarExtra()
  const back = onBack ?? (backTo !== undefined ? () => goBack(backTo) : undefined)
  return (
    <header className={back ? 'topbar has-back' : 'topbar'}>
      {back && <IconButton icon="back" label="Quay lại" onClick={back} />}
      <h1>{title}</h1>
      {actions}
      {extra}
    </header>
  )
}

/** Biến CSS giữ chiều cao thật của Dock đang hiện, để `Screen` chừa đúng khoảng đệm dưới. */
const DOCK_HEIGHT_VAR = '--dock-height'

/**
 * Thanh thao tác chính ghim ở đáy (trên thanh tab khi `aboveTabs`). Đo chiều cao thật của mình
 * (đổi theo cỡ chữ hệ thống, số dòng chữ…) vào biến CSS `--dock-height`, để nội dung cuối trang
 * không bị Dock che.
 */
export function Dock({ aboveTabs, children }: { aboveTabs?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const dock = ref.current
    if (!dock) return
    const root = document.documentElement.style
    const update = () => root.setProperty(DOCK_HEIGHT_VAR, `${dock.offsetHeight}px`)
    update()
    if (typeof ResizeObserver === 'undefined') return () => root.removeProperty(DOCK_HEIGHT_VAR)
    const observer = new ResizeObserver(update)
    observer.observe(dock)
    return () => {
      observer.disconnect()
      root.removeProperty(DOCK_HEIGHT_VAR)
    }
  }, [])
  return (
    <div ref={ref} className={aboveTabs ? 'dock above-tabs' : 'dock'}>
      <div>{children}</div>
    </div>
  )
}

/** Tiêu đề một phần trong trang. */
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="section-title">{children}</h2>
}

/**
 * Một khối nội dung có đầu khối riêng (icon, tiêu đề, phần phụ bên phải) và thân khối viền bo góc, để
 * nội dung con tách bạch với tiêu đề và với các khối khác. `label` là tên vùng cho trình đọc màn hình.
 */
export function Panel({
  icon,
  title,
  aside,
  label,
  children,
}: {
  icon: IconName
  title: ReactNode
  aside?: ReactNode
  label: string
  children: ReactNode
}) {
  return (
    <section className="panel" aria-label={label}>
      <header>
        <Icon name={icon} />
        <h2 className="grow">{title}</h2>
        {aside}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}

/** Trạng thái trống của một danh sách (chưa có dữ liệu, không tìm thấy): icon khay trống và lời nhắn. */
export function Empty({ icon = 'empty', children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        <Icon name={icon} />
      </span>
      <p>{children}</p>
    </div>
  )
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
  /** Tên đầy đủ cho trình đọc màn hình khi `label` là chữ rút gọn. */
  ariaLabel?: string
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
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          aria-label={option.ariaLabel}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
