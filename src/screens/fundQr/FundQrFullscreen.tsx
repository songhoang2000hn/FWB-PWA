import { useCurrentGroup } from '../../app/groupLedger'
import { QrFullscreen } from '../../ui'
import { FUND_QR_CAPTION } from './fundQrText'

/** QR Quỹ của Nhóm đang mở, phóng to toàn màn hình. Nhóm chưa có QR Quỹ thì không hiện gì. */
export function FundQrFullscreen({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { group } = useCurrentGroup()
  if (!group.fundQr) return null
  return <QrFullscreen open={open} payload={group.fundQr} title={group.name} caption={FUND_QR_CAPTION} onClose={onClose} />
}
