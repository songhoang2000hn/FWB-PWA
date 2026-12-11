import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button, IconButton } from './Button'
import { usePresence } from './presence'

export interface SheetProps {
  open: boolean
  title: string
  onClose: () => void
  children?: ReactNode
  /** Các nút ở đáy sheet. */
  footer?: ReactNode
}

/**
 * Bottom sheet, dựng trên `<dialog>` modal: có sẵn khoá focus, phím Esc, nằm trên mọi lớp.
 * Bấm ra nền tối hoặc nút đóng để đóng. Trượt lên khi mở, trượt xuống khi đóng (`usePresence`).
 */
export function Sheet({ open, title, onClose, children, footer }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const present = usePresence(open)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // showModal() tự focus nút đầu tiên (nút Đóng) và hiện viền focus trên iOS. Không có ô nào
      // tự focus (`autoFocus`) thì focus vào chính sheet.
      if (document.activeElement?.closest('.sheet-header')) dialog.focus()
    }
  }, [open, present])

  // Đóng hẳn <dialog> trước khi gỡ khỏi trang, để trình duyệt trả focus về chỗ cũ.
  useLayoutEffect(() => {
    if (!present) return
    const dialog = ref.current
    return () => {
      if (dialog?.open) dialog.close()
    }
  }, [present])

  if (!present) return null
  return (
    <dialog
      ref={ref}
      className={open ? 'sheet' : 'sheet closing'}
      tabIndex={-1}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // Bấm vào chính <dialog> (phần nền ngoài nội dung) là bấm ra ngoài.
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="grab" aria-hidden="true" />
      <div className="sheet-header">
        <h2>{title}</h2>
        <IconButton icon="close" label="Đóng" onClick={onClose} />
      </div>
      {children && <div className="sheet-body">{children}</div>}
      {footer && <div className="sheet-footer">{footer}</div>}
    </dialog>
  )
}

export interface ConfirmSheetProps {
  open: boolean
  title: string
  message?: ReactNode
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Nút xác nhận màu đỏ (xoá, đăng xuất). Mặc định có. */
  danger?: boolean
  busy?: boolean
}

/** Hỏi lại trước một thao tác khó hoàn tác. */
export function ConfirmSheet({ open, title, message, confirmLabel, onConfirm, onCancel, danger = true, busy }: ConfirmSheetProps) {
  return (
    <Sheet
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="cancel" onClick={onCancel}>
            Huỷ
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} busy={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message && <p>{message}</p>}
    </Sheet>
  )
}

export interface ConfirmDeleteProps {
  open: boolean
  /** Tên bản ghi sắp xoá, ví dụ "Buổi chơi 11/12". */
  what: string
  /** Hậu quả cần nói rõ, ví dụ "Số dư và Kho cầu sẽ được tính lại." */
  consequence?: ReactNode
  onConfirm: () => void
  onCancel: () => void
  busy?: boolean
}

/** Hộp xác nhận xoá một bản ghi (spec #1, user story 80). */
export function ConfirmDelete({ open, what, consequence, onConfirm, onCancel, busy }: ConfirmDeleteProps) {
  return (
    <ConfirmSheet
      open={open}
      title={`Xoá ${what}?`}
      message={consequence ?? 'Không hoàn tác được.'}
      confirmLabel="Xoá"
      onConfirm={onConfirm}
      onCancel={onCancel}
      busy={busy}
    />
  )
}
