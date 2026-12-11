import { useEffect, useRef } from 'react'
import { IconButton } from './Button'
import { QrCode } from './QrCode'

export interface QrFullscreenProps {
  open: boolean
  /** Chuỗi để vẽ QR. */
  payload: string
  /** Tiêu đề dưới QR (tên Nhóm). */
  title: string
  /** Dòng chú thích dưới tiêu đề. */
  caption: string
  onClose: () => void
}

/**
 * QR phóng to phủ cả màn hình để người khác quét. Luôn nền trắng chữ tối, kể cả ở chế độ tối, để camera
 * đọc chắc chắn. Dựng trên `<dialog>` modal như sheet: khoá focus, phím Esc đóng.
 */
export function QrFullscreen({ open, payload, title, caption, onClose }: QrFullscreenProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog || !open || dialog.open) return
    dialog.showModal()
    dialog.focus()
    return () => dialog.close()
  }, [open])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      className="qr-full"
      tabIndex={-1}
      aria-label={`QR: ${title}`}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <IconButton icon="close" label="Đóng" className="close" onClick={onClose} />
      <div className="qr-box">
        <QrCode payload={payload} label={`Mã QR của ${title}`} />
      </div>
      <h2>{title}</h2>
      <p>{caption}</p>
    </dialog>
  )
}
