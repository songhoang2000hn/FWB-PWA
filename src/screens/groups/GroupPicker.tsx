import { Fragment, useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../../app/authContext'
import { useGroups } from '../../app/groupsContext'
import { paths } from '../../app/routes'
import type { Group } from '../../data'
import { groupRole } from '../../domain'
import { Empty, Icon, Initials, MoreLoader, SearchInput, Spinner, Tag, formatDate, useIncrementalList, useToast } from '../../ui'
import { filterGroups, splitGroups, visibleGroups } from './groupList'

export interface GroupPickerProps {
  /** Các Nhóm để chọn (chưa lọc, chưa sắp). */
  groups: readonly Group[]
  /** Nhóm đang xem: đứng đầu danh sách, có tag "Đang xem". */
  currentGroupId?: string
  /** Gọi sau khi bấm một Nhóm (ví dụ đóng sheet). */
  onPicked?: () => void
  /** Bấm Nhóm đang xem thì mở Tổng quan của nó (màn Các Nhóm); không có thì chỉ gọi `onPicked` (sheet). */
  openCurrent?: boolean
  /** Nội dung giữa ô tìm và danh sách (bộ lọc Đang dùng | Đã xoá). */
  filter?: ReactNode
  /** Đổi thì danh sách hiện lại từ 20 dòng đầu (ví dụ đổi bộ lọc). */
  resetKey?: string
  /** Lời nhắn khi chưa có Nhóm nào (không phải do ô tìm). */
  emptyText?: string
  /**
   * Vẽ dòng riêng thay cho dòng bấm-để-chuyển-Nhóm (danh sách Nhóm đã xoá: dòng có nút Khôi phục). Khi có,
   * danh sách giữ nguyên thứ tự của `groups` (chỉ lọc theo ô tìm) và không có Nhóm đang xem.
   */
  renderRow?: (group: Group) => ReactNode
}

/**
 * Ô tìm theo tên và danh sách Nhóm hiện dần (20 dòng một lượt): Nhóm đang xem đầu tiên, còn lại theo tên
 * A–Z. Bấm cả dòng để chuyển sang Nhóm đó, kèm toast. Dùng ở màn Các Nhóm, sheet Chọn Nhóm và màn
 * Không mở được Nhóm.
 */
export function GroupPicker({
  groups,
  currentGroupId,
  onPicked,
  openCurrent,
  filter,
  resetKey = '',
  emptyText = 'Chưa có Nhóm nào.',
  renderRow,
}: GroupPickerProps) {
  const [, navigate] = useLocation()
  const toast = useToast()
  const { uid } = useCurrentUser()
  const [query, setQuery] = useState('')
  const rows = renderRow ? filterGroups(groups, query) : visibleGroups(groups, currentGroupId, query)
  const list = useIncrementalList(rows, `${resetKey}\n${query.trim().toLocaleLowerCase('vi')}`)

  function pick(group: Group) {
    onPicked?.()
    if (group.id === currentGroupId) {
      if (openCurrent) navigate(paths.group(group.id))
      return
    }
    navigate(paths.group(group.id))
    toast(`Đã chuyển sang ${group.name}`)
  }

  return (
    <>
      <SearchInput label="Tìm tên Nhóm" placeholder="Tìm tên Nhóm" value={query} onChange={setQuery} />
      {filter}
      <div role="list" aria-label="Các Nhóm" className="group-list">
        {list.shown.map((group) =>
          renderRow ? (
            <Fragment key={group.id}>{renderRow(group)}</Fragment>
          ) : (
            <GroupRow
              key={group.id}
              group={group}
              current={group.id === currentGroupId}
              viewer={groupRole(group, uid) === 'viewer'}
              onPick={pick}
            />
          ),
        )}
      </div>
      {list.loader && <MoreLoader {...list.loader} />}
      {rows.length === 0 && <Empty>{query.trim() ? 'Không tìm thấy Nhóm.' : emptyText}</Empty>}
    </>
  )
}

/**
 * Một dòng Nhóm: avatar vuông chữ viết tắt tên, tên (Nhóm mình là Người xem có tag "Người xem"), ngày Mở sổ; Nhóm
 * đang xem có tag thay mũi tên.
 */
function GroupRow({
  group,
  current,
  viewer,
  onPick,
}: {
  group: Group
  current: boolean
  viewer: boolean
  onPick: (group: Group) => void
}) {
  return (
    <div role="listitem" className="list-row row-link">
      <Initials name={group.name} shape="square" />
      <button type="button" className="row-button" onClick={() => onPick(group)}>
        <b>{group.name}</b>
        {viewer && (
          <>
            {' '}
            <Tag tone="member">Người xem</Tag>
          </>
        )}
        <small className="group-opening">
          <Icon name="book" />
          Mở sổ {formatDate(group.opening.date)}
        </small>
      </button>
      {current ? (
        <Tag tone="good">Đang xem</Tag>
      ) : (
        <span className="row-chevron" aria-hidden="true">
          <Icon name="chevron" />
        </span>
      )}
    </div>
  )
}

/**
 * Danh sách Nhóm đang dùng của Thủ quỹ (đọc từ `useGroups`), có ô tìm và hiện dần. Dùng ở sheet Chọn Nhóm
 * và màn Không mở được Nhóm.
 */
export function GroupList(props: Omit<GroupPickerProps, 'groups'>) {
  const groups = useGroups()
  if (groups.status === 'loading') return <Spinner label="Đang tải danh sách Nhóm" />
  if (groups.status === 'error') return <p className="error-text">Không tải được danh sách Nhóm.</p>
  return <GroupPicker {...props} groups={splitGroups(groups.groups).active} />
}
