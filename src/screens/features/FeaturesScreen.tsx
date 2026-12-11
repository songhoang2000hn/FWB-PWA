import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { Icon, IconButton, Screen, SectionTitle, TopBar } from '../../ui'
import { FEATURES, MAX_PINNED, featureSubtitle, pinnedFeatures } from './featureList'
import { usePinnedFeatures } from './usePinnedFeatures'

/**
 * Trang Tính năng của Nhóm: mọi màn của Nhóm ngoài các tab, và nút ☆ để ghim lối tắt lên Tổng quan
 * (tối đa 4 mục, xếp theo thứ tự danh sách).
 */
export function FeaturesScreen() {
  const { group } = useCurrentGroup()
  const [, navigate] = useLocation()
  const [pinned, togglePin] = usePinnedFeatures()
  const shown = pinnedFeatures(pinned)

  return (
    <Screen>
      <TopBar title="Tính năng" backTo={paths.group(group.id)} />
      <div className="pad">
        <SectionTitle>Lối tắt trên Tổng quan</SectionTitle>
        <ul className="shortcut-preview" aria-label="Lối tắt đang ghim">
          {shown.map((feature) => (
            <li key={feature.id}>
              <Icon name={feature.icon} />
              {feature.short}
            </li>
          ))}
          {Array.from({ length: MAX_PINNED - shown.length }, (_, i) => (
            <li key={`empty-${i}`} className="empty">
              Còn trống
            </li>
          ))}
        </ul>
        <p className="note">Bấm ☆ ở mỗi dòng để ghim hoặc bỏ ghim, tối đa {MAX_PINNED}. Nút "Tất cả" luôn nằm cuối hàng lối tắt.</p>

        <SectionTitle>{group.name}</SectionTitle>
        <div role="list" aria-label="Tính năng của Nhóm">
          {FEATURES.map((feature) => {
            const isPinned = pinned.includes(feature.id)
            return (
              <div role="listitem" key={feature.id} aria-label={feature.title} className="list-row row-link">
                <span className="option-icon">
                  <Icon name={feature.icon} />
                </span>
                <button type="button" className="row-button" onClick={() => navigate(feature.path(group.id))}>
                  <b>{feature.title}</b>
                  <small>{featureSubtitle(feature, group)}</small>
                </button>
                <IconButton
                  icon="star"
                  className="pin"
                  aria-pressed={isPinned}
                  label={`Ghim ${feature.title} lên Tổng quan`}
                  onClick={() => togglePin(feature.id)}
                />
              </div>
            )
          })}
        </div>
      </div>
    </Screen>
  )
}
