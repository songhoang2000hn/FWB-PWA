import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { useGroups } from '../../app/groupsContext'
import { paths } from '../../app/routes'
import { Button, Dock, Screen, Segmented, Spinner, TopBar } from '../../ui'
import { DeletedGroupRow } from './DeletedGroupRow'
import { GroupPicker } from './GroupPicker'
import { splitGroups } from './groupList'

type GroupView = 'active' | 'deleted'

/**
 * Màn Các Nhóm (mở từ tab Thêm): tìm theo tên, danh sách Nhóm hiện dần, bấm để chuyển Nhóm; Dock có nút
 * Tạo Nhóm mới. Bộ lọc "Đang dùng | Đã xoá" chỉ hiện khi có Nhóm đã xoá (`splitGroups`); mục Đã xoá xếp
 * Nhóm xoá gần nhất lên đầu, mỗi dòng có nút Khôi phục và không bấm để mở được.
 */
export function GroupsScreen() {
  const { group } = useCurrentGroup()
  const groups = useGroups()
  const [, navigate] = useLocation()
  const [view, setView] = useState<GroupView>('active')

  let body
  if (groups.status === 'loading') body = <Spinner label="Đang tải danh sách Nhóm" />
  else if (groups.status === 'error') body = <p className="error-text">Không tải được danh sách Nhóm.</p>
  else {
    const { active, deleted } = splitGroups(groups.groups)
    // Hết Nhóm đã xoá (vừa Khôi phục Nhóm cuối) thì quay về Đang dùng.
    const shownView = deleted.length > 0 ? view : 'active'
    body = (
      <GroupPicker
        groups={shownView === 'deleted' ? deleted : active}
        currentGroupId={group.id}
        openCurrent
        resetKey={shownView}
        emptyText={shownView === 'deleted' ? 'Không có Nhóm nào đã xoá.' : 'Chưa có Nhóm nào.'}
        renderRow={shownView === 'deleted' ? (deletedGroup) => <DeletedGroupRow group={deletedGroup} /> : undefined}
        filter={
          deleted.length > 0 && (
            <div className="group-filter">
              <Segmented
                label="Lọc Nhóm"
                options={[
                  { value: 'active', label: `Đang dùng (${active.length})` },
                  { value: 'deleted', label: `Đã xoá (${deleted.length})` },
                ]}
                value={shownView}
                onChange={setView}
              />
            </div>
          )
        }
      />
    )
  }

  return (
    <Screen withDock>
      <TopBar title="Các Nhóm" backTo={paths.group(group.id, 'more')} />
      <div className="pad">{body}</div>
      <Dock>
        <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newGroup)}>
          Tạo Nhóm mới
        </Button>
      </Dock>
    </Screen>
  )
}
