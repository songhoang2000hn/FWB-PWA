import { useLocation } from 'wouter'
import { paths } from '../../app/routes'
import { Icon } from '../../ui'
import { pinnedFeatures } from './featureList'
import { usePinnedFeatures } from './usePinnedFeatures'

/** Dải chip lối tắt cuộn ngang dưới thẻ Số dư Quỹ: các mục đang ghim, cuối cùng luôn là "Tất cả". */
export function ShortcutStrip({ groupId }: { groupId: string }) {
  const [, navigate] = useLocation()
  const [pinned] = usePinnedFeatures()
  return (
    <nav className="shortcut-strip" aria-label="Lối tắt">
      {pinnedFeatures(pinned).map((feature) => (
        <button key={feature.id} type="button" onClick={() => navigate(feature.path(groupId))}>
          <Icon name={feature.icon} />
          {feature.short}
        </button>
      ))}
      <button type="button" onClick={() => navigate(paths.features(groupId))}>
        <Icon name="grid" />
        Tất cả
      </button>
    </nav>
  )
}
