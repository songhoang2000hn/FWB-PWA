import { useLocation } from 'wouter'
import { paths } from '../app/routes'
import { Button, Icon, Sheet } from '../ui'
import { GroupList } from './groups'

/**
 * Bottom sheet chọn Nhóm, mở từ header Tổng quan: cùng danh sách với màn Các Nhóm (ô tìm, hiện dần).
 * Footer: "Tất cả" mở màn Các Nhóm, "Tạo Nhóm mới".
 */
export function GroupSwitcherSheet({ open, onClose, currentGroupId }: { open: boolean; onClose: () => void; currentGroupId: string }) {
  const [, navigate] = useLocation()
  return (
    <Sheet
      open={open}
      title="Chọn Nhóm"
      onClose={onClose}
      footer={
        <>
          {/* "Tất cả" mở màn Các Nhóm (tìm, Khôi phục Nhóm đã xoá). */}
          <Button
            icon="grid"
            onClick={() => {
              onClose()
              navigate(paths.groups(currentGroupId))
            }}
          >
            Tất cả
          </Button>
          <Button
            variant="primary"
            icon="plus"
            onClick={() => {
              onClose()
              navigate(paths.newGroup)
            }}
          >
            Tạo Nhóm mới
          </Button>
        </>
      }
    >
      <GroupList currentGroupId={currentGroupId} onPicked={onClose} />
    </Sheet>
  )
}

/** Nút trên header hiện tên Nhóm đang xem, bấm để chuyển Nhóm. `viewer`: mình là Người xem của Nhóm này. */
export function GroupButton({ name, viewer, onClick }: { name: string; viewer?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="group-button" onClick={onClick} aria-label={`Nhóm: ${name}. Chuyển Nhóm`}>
      <small>{viewer ? 'Nhóm · Người xem' : 'Nhóm'}</small>
      <b>
        <span>{name}</span>
        <Icon name="down" />
      </b>
    </button>
  )
}
