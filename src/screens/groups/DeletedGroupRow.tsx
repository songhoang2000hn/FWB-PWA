import { useState } from 'react'
import { dataLayer, type Group } from '../../data'
import { todayInVietnam } from '../../domain'
import { Button, Icon, Initials, formatDate, useToast } from '../../ui'

/**
 * Một dòng Nhóm đã xoá (màn Các Nhóm, mục Đã xoá): tên, "Mở sổ dd/mm/yyyy · Xoá ngày dd/mm/yyyy" và nút
 * Khôi phục. Không bấm vào để mở Nhóm được: Nhóm đã xoá chỉ xem lại được sau khi Khôi phục.
 */
export function DeletedGroupRow({ group, onRestored }: { group: Group; onRestored?: (group: Group) => void }) {
  const toast = useToast()
  const [restoring, setRestoring] = useState(false)

  function restore() {
    setRestoring(true)
    // Không chờ server: Nhóm quay lại danh sách ngay nhờ bộ nhớ đệm, kể cả khi offline.
    dataLayer.restoreGroup(group.id).catch(() => {
      setRestoring(false)
      toast(`Không khôi phục được ${group.name}. Thử lại sau.`)
    })
    toast(`Đã khôi phục ${group.name}`)
    onRestored?.(group)
  }

  return (
    <div role="listitem" aria-label={group.name} className="list-row">
      <Initials name={group.name} shape="square" />
      <div className="grow">
        <b>{group.name}</b>
        <small className="group-opening">
          <Icon name="book" />
          Mở sổ {formatDate(group.opening.date)} · Xoá ngày {formatDate(todayInVietnam(new Date(group.deletedAt ?? 0)))}
        </small>
      </div>
      <Button size="sm" icon="restore" busy={restoring} onClick={restore}>
        Khôi phục
      </Button>
    </div>
  )
}
