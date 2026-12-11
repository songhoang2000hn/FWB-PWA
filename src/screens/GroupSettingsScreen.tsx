import { useLocation } from 'wouter'
import { useCurrentGroup } from '../app/groupLedger'
import { paths } from '../app/routes'
import { dataLayer } from '../data'
import { Screen, TopBar, useToast } from '../ui'
import { GroupForm, type GroupFormValues } from './GroupForm'

/** Sửa tên Nhóm và Mở sổ; mọi con số tự tính lại từ dữ liệu gốc. */
export function GroupSettingsScreen() {
  const { group } = useCurrentGroup()
  const [, navigate] = useLocation()
  const toast = useToast()
  const back = paths.group(group.id, 'more')

  function save(values: GroupFormValues) {
    // Không chờ server (có thể đang offline): thay đổi hiện ngay từ bộ nhớ đệm.
    dataLayer.updateGroup(group.id, values).catch(() => toast('Không lưu được thay đổi lên máy chủ.'))
    toast('Đã lưu')
    navigate(back)
  }

  return (
    <Screen withDock>
      <TopBar title="Sửa Nhóm và Mở sổ" backTo={back} />
      <GroupForm initial={{ name: group.name, opening: group.opening }} submitLabel="Lưu" onSubmit={save} />
    </Screen>
  )
}
