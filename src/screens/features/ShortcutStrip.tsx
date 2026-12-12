import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { Icon } from '../../ui'
import { FundQrFullscreen } from '../fundQr'
import { FUND_QR_FEATURE, pinnedFeatures, type Feature } from './featureList'
import { usePinnedFeatures } from './usePinnedFeatures'

/**
 * Dải chip lối tắt cuộn ngang dưới thẻ Số dư Quỹ: các mục đang ghim, cuối cùng luôn là "Tất cả".
 * Chip QR Quỹ mở thẳng QR toàn màn hình khi Nhóm đã có QR; chưa có thì mở màn QR Quỹ để tải lên. Người xem không
 * thấy chip của tính năng chỉ dành cho Thủ quỹ.
 */
export function ShortcutStrip() {
  const { group } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const [pinned] = usePinnedFeatures()
  const [showingQr, setShowingQr] = useState(false)

  function open(feature: Feature) {
    if (feature.id === FUND_QR_FEATURE && group.fundQr) setShowingQr(true)
    else navigate(feature.path(group.id))
  }

  return (
    <>
      <nav className="shortcut-strip" aria-label="Lối tắt">
        {pinnedFeatures(pinned, canWrite).map((feature) => (
          <button key={feature.id} type="button" onClick={() => open(feature)}>
            <Icon name={feature.icon} />
            {feature.short}
          </button>
        ))}
        <button type="button" onClick={() => navigate(paths.features(group.id))}>
          <Icon name="grid" />
          Tất cả
        </button>
      </nav>
      <FundQrFullscreen open={showingQr} onClose={() => setShowingQr(false)} />
    </>
  )
}
