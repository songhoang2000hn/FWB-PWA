import { Button, FileButton, QrCode } from '../../ui'
import { useFundQrImage } from './useFundQrImage'

/**
 * Mục "QR Quỹ" không bắt buộc trong form Tạo Nhóm và Sửa Nhóm. Chỉ đổi giá trị của form; QR được lưu
 * khi gửi form.
 */
export function FundQrField({ value, onChange }: { value: string | undefined; onChange: (value: string | undefined) => void }) {
  const image = useFundQrImage(onChange)
  return (
    <div className="qr-section">
      {value ? (
        <>
          <div className="qr-field">
            <div className="qr-thumb">
              <QrCode payload={value} label="QR Quỹ đã chọn" />
            </div>
            <div className="grow">
              <b>Đã có QR Quỹ</b>
              <small>Hiện ở màn QR Quỹ và chi tiết Buổi chơi</small>
            </div>
          </div>
          <div className="button-row">
            <FileButton size="sm" icon="upload" accept="image/*" busy={image.reading} onFile={image.read}>
              Đổi
            </FileButton>
            <Button
              size="sm"
              variant="cancel"
              aria-label="Xoá QR Quỹ"
              onClick={() => {
                image.clearError()
                onChange(undefined)
              }}
            >
              Xoá
            </Button>
          </div>
        </>
      ) : (
        <FileButton variant="dashed" full icon="upload" accept="image/*" busy={image.reading} onFile={image.read}>
          Tải ảnh QR lên (không bắt buộc)
        </FileButton>
      )}
      {image.error && (
        <span className="error-text" role="alert">
          {image.error}
        </span>
      )}
    </div>
  )
}
