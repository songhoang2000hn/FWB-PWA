import { useLocation } from 'wouter'
import { useGroups } from '../app/groupsContext'
import { paths } from '../app/routes'
import type { Group } from '../data'
import { Button, Icon, OptionRow, Sheet, Spinner, Tag, formatDate, useToast } from '../ui'

/** Danh sách Nhóm để chuyển qua lại; Nhóm đang xem có dấu riêng. */
export function GroupList({ currentGroupId, onPicked }: { currentGroupId?: string; onPicked?: () => void }) {
  const groups = useGroups()
  const [, navigate] = useLocation()
  const toast = useToast()

  if (groups.status === 'loading') return <Spinner label="Đang tải danh sách Nhóm" />
  if (groups.status === 'error') return <p className="error-text">Không tải được danh sách Nhóm.</p>

  function pick(group: Group) {
    onPicked?.()
    if (group.id === currentGroupId) return
    navigate(paths.group(group.id))
    toast(`Đã chuyển sang ${group.name}`)
  }

  return (
    <div role="list" aria-label="Các Nhóm">
      {groups.groups.map((group) => (
        <div role="listitem" key={group.id}>
          <OptionRow
            title={group.name}
            subtitle={`Mở sổ ${formatDate(group.opening.date)}`}
            trailing={group.id === currentGroupId ? <Tag tone="good">Đang xem</Tag> : undefined}
            onClick={() => pick(group)}
          />
        </div>
      ))}
    </div>
  )
}

/** Bottom sheet chọn Nhóm, mở từ header Tổng quan. */
export function GroupSwitcherSheet({ open, onClose, currentGroupId }: { open: boolean; onClose: () => void; currentGroupId: string }) {
  const [, navigate] = useLocation()
  return (
    <Sheet
      open={open}
      title="Chọn Nhóm"
      onClose={onClose}
      footer={
        <Button
          variant="primary"
          full
          icon="plus"
          onClick={() => {
            onClose()
            navigate(paths.newGroup)
          }}
        >
          Tạo Nhóm mới
        </Button>
      }
    >
      <GroupList currentGroupId={currentGroupId} onPicked={onClose} />
    </Sheet>
  )
}

/** Nút trên header hiện tên Nhóm đang xem, bấm để chuyển Nhóm. */
export function GroupButton({ name, onClick }: { name: string; onClick: () => void }) {
  return (
    <button type="button" className="group-button" onClick={onClick} aria-label={`Nhóm: ${name}. Chuyển Nhóm`}>
      <small>Nhóm</small>
      <b>
        <span>{name}</span>
        <Icon name="down" />
      </b>
    </button>
  )
}
