import { useState } from 'react'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import { Button, ConfirmSheet, Empty, FileButton, QrCode, Screen, TopBar, useToast } from '../../ui'
import { FundQrFullscreen } from './FundQrFullscreen'
import { FUND_QR_CAPTION } from './fundQrText'
import { useFundQrImage } from './useFundQrImage'

/**
 * Màn QR Quỹ (`/groups/:id/qr`): xem QR Quỹ của Nhóm, mở toàn màn hình, đổi hoặc xoá QR; Nhóm chưa có
 * QR thì chọn ảnh QR để tải lên. Thay đổi lưu ngay, không cần bấm Lưu. Người xem chỉ xem và mở toàn màn hình.
 */
export function FundQrScreen() {
  const { group } = useCurrentGroup()
  const canWrite = useCanWrite()
  const toast = useToast()
  const [fullscreen, setFullscreen] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const image = useFundQrImage((payload) => {
    dataLayer.updateGroup(group.id, { fundQr: payload }).catch(() => toast('Không lưu được QR Quỹ lên máy chủ.'))
    toast('Đã lưu QR Quỹ')
  })

  function remove() {
    setConfirmingDelete(false)
    image.clearError()
    dataLayer.updateGroup(group.id, { fundQr: null }).catch(() => toast('Không xoá được QR Quỹ trên máy chủ.'))
    toast('Đã xoá QR Quỹ')
  }

  return (
    <Screen>
      <TopBar title="QR Quỹ" backTo={paths.features(group.id)} />
      <div className="pad">
        {group.fundQr ? (
          <>
            <div className="qr-card">
              <div className="qr-box">
                <QrCode payload={group.fundQr} label={`QR Quỹ của ${group.name}`} />
              </div>
              <b>{group.name}</b>
              <small>{FUND_QR_CAPTION}</small>
            </div>
            <Button full icon="qr" onClick={() => setFullscreen(true)}>
              Mở toàn màn hình
            </Button>
            {canWrite && (
            <div className="button-row">
              <FileButton icon="upload" accept="image/*" busy={image.reading} onFile={image.read}>
                Đổi QR
              </FileButton>
              <Button variant="cancel" icon="trash" onClick={() => setConfirmingDelete(true)}>
                Xoá QR
              </Button>
            </div>
            )}
          </>
        ) : (
          <>
            {canWrite ? (
              <>
                <Empty icon="qr">Nhóm chưa có QR Quỹ. Tải ảnh QR chuyển khoản (ngân hàng, MoMo…) để Người chơi quét trả tiền.</Empty>
                <FileButton variant="primary" full icon="upload" accept="image/*" busy={image.reading} onFile={image.read}>
                  Chọn ảnh QR
                </FileButton>
              </>
            ) : (
              <Empty icon="qr">Nhóm chưa có QR Quỹ.</Empty>
            )}
          </>
        )}
        {image.error && (
          <p className="error-text qr-error" role="alert">
            {image.error}
          </p>
        )}
        {canWrite && (
        <p className="note qr-note">
          Ảnh chụp màn hình QR từ app ngân hàng hoặc ví là được. App đọc mã trong ảnh và vẽ lại QR, nên logo trên ảnh gốc sẽ
          không còn.
        </p>
        )}
      </div>
      <FundQrFullscreen open={fullscreen} onClose={() => setFullscreen(false)} />
      <ConfirmSheet
        open={confirmingDelete}
        title="Xoá QR Quỹ?"
        message="Người chơi sẽ không quét được QR trong app nữa. Tải lại ảnh QR bất cứ lúc nào."
        confirmLabel="Xoá QR"
        onConfirm={remove}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}
