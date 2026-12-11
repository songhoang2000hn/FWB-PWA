import { useCurrentGroup } from '../app/groupLedger'
import { paths } from '../app/routes'
import { dataLayer } from '../data'
import { Screen, TopBar, useToast, useGoBack } from '../ui'
import { GroupForm, type GroupFormValues } from './GroupForm'

/** Sửa tên Nhóm, QR Quỹ và Mở sổ; mọi con số tự tính lại từ dữ liệu gốc. */
export function GroupSettingsScreen() {
  const { group } = useCurrentGroup()
  const goBack = useGoBack()
  const toast = useToast()
  const back = paths.features(group.id)

  function save(values: GroupFormValues) {
    // Không chờ server (có thể đang offline): thay đổi hiện ngay từ bộ nhớ đệm.
    dataLayer.updateGroup(group.id, { ...values, fundQr: values.fundQr ?? null }).catch(() => toast('Không lưu được thay đổi lên máy chủ.'))
    toast('Đã lưu')
    goBack(back)
  }

  return (
    <Screen withDock>
      <TopBar title="Sửa Nhóm và Mở sổ" backTo={back} />
      <GroupForm initial={{ name: group.name, opening: group.opening, fundQr: group.fundQr }} submitLabel="Lưu" onSubmit={save} />
    </Screen>
  )
}
