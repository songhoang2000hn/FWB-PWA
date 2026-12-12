import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { useGroups } from '../../app/groupsContext'
import { markGroupGone } from '../../app/lastGroup'
import { paths } from '../../app/routes'
import { dataLayer } from '../../data'
import { ConfirmSheet, Icon, IconButton, OptionRow, Screen, SectionTitle, TopBar, useToast } from '../../ui'
import { splitGroups, visibleGroups } from '../groups'
import { MAX_PINNED, featureSubtitle, pinnedFeatures, visibleFeatures } from './featureList'
import { usePinnedFeatures } from './usePinnedFeatures'

/**
 * Trang Tính năng của Nhóm: mọi màn của Nhóm ngoài các tab, và nút ☆ để ghim lối tắt lên Tổng quan
 * (tối đa 4 mục, xếp theo thứ tự danh sách). Cuối trang là dòng Xoá Nhóm (màu đỏ, không ghim được). Người xem
 * không thấy Sửa Nhóm, Kiểm quỹ, Tài khoản liên kết và Xoá Nhóm.
 */
export function FeaturesScreen() {
  const { group } = useCurrentGroup()
  const canWrite = useCanWrite()
  const user = useCurrentUser()
  const groups = useGroups()
  const toast = useToast()
  const [, navigate] = useLocation()
  const [pinned, togglePin] = usePinnedFeatures()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const shown = pinnedFeatures(pinned, canWrite)

  /**
   * Xoá Nhóm (xoá mềm): chuyển sang Nhóm đang dùng khác (đầu danh sách A–Z) trước rồi mới ghi, để khung Nhóm
   * không kịp thấy Nhóm đang xem bị xoá. Không còn Nhóm đang dùng nào thì về màn bắt đầu (Khôi phục được ở đó).
   */
  function deleteGroup() {
    const others = groups.status === 'ready' ? splitGroups(groups.groups).active.filter((g) => g.id !== group.id) : []
    const next = visibleGroups(others, undefined, '')[0]
    setConfirmingDelete(false)
    markGroupGone(user.uid, group.id)
    navigate(next ? paths.group(next.id) : paths.home, { replace: true })
    toast(`Đã xoá ${group.name}`)
    dataLayer.deleteGroup(group.id).catch(() => toast(`Không xoá được ${group.name}. Thử lại sau.`))
  }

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
          {visibleFeatures(canWrite).map((feature) => {
            const isPinned = pinned.includes(feature.id)
            return (
              <div role="listitem" key={feature.id} aria-label={feature.title} className="list-row row-link">
                <span className="option-icon">
                  <Icon name={feature.icon} />
                </span>
                <button type="button" className="row-button" onClick={() => navigate(feature.path(group.id))}>
                  <b>{feature.title}</b>
                  <small>{featureSubtitle(feature, group, canWrite)}</small>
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

        {canWrite && (
          <div style={{ marginTop: 8 }}>
            <OptionRow
              icon="trash"
              title="Xoá Nhóm"
              subtitle="Ẩn Nhóm khỏi mọi danh sách, Khôi phục được ở màn Các Nhóm"
              danger
              trailing={null}
              onClick={() => setConfirmingDelete(true)}
            />
          </div>
        )}
      </div>
      <ConfirmSheet
        open={confirmingDelete}
        title={`Xoá Nhóm ${group.name}?`}
        message="Nhóm sẽ ẩn khỏi mọi danh sách. Dữ liệu được giữ nguyên; Khôi phục được ở màn Các Nhóm, mục Đã xoá."
        confirmLabel="Xoá Nhóm"
        onConfirm={deleteGroup}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}
