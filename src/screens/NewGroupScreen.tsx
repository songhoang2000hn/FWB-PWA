import { useState } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useGroups } from '../app/groupsContext'
import { paths } from '../app/routes'
import { dataLayer, type Created } from '../data'
import { todayInVietnam } from '../domain'
import { LinkButton, Screen, SectionTitle, TopBar, useToast } from '../ui'
import { GroupForm, type GroupFormValues } from './GroupForm'
import { DeletedGroupRow, splitGroups } from './groups'

const COMMIT_WAIT_MS = 5000
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Tạo Nhóm kèm Mở sổ; Thủ quỹ được thêm vào Danh bạ (là Khách) và Liên kết luôn với Người chơi đó. Khi Thủ quỹ chưa có Nhóm đang dùng nào, đây là màn hình đầu tiên sau đăng nhập; nếu
 * khi đó còn Nhóm đã xoá thì hiện kèm để Khôi phục (màn Các Nhóm cần một Nhóm đang mở mới vào được).
 */
export function NewGroupScreen() {
  const [, navigate] = useLocation()
  const toast = useToast()
  const groups = useGroups()
  const user = useCurrentUser()
  const lists = groups.status === 'ready' ? splitGroups(groups.groups) : null
  const firstGroup = lists !== null && lists.active.length === 0
  const deleted = firstGroup ? lists.deleted : []

  const [creating, setCreating] = useState(false)

  async function create(values: GroupFormValues) {
    let created: Created
    try {
      created = dataLayer.createGroup({ ...values, myPlayerName: values.myPlayerName ?? user.displayName ?? '' })
    } catch {
      toast('Không tạo được Nhóm. Thử lại sau.')
      return
    }
    setCreating(true)
    // Có mạng thì chờ server nhận Nhóm (thường rất nhanh) để mở Nhóm không bị Security Rules từ chối;
    // mất mạng hoặc chờ quá lâu thì vẫn mở ngay, Nhóm mới có sẵn trong bộ nhớ đệm.
    const failed = await Promise.race([
      created.committed.then(() => false, () => true),
      delay(navigator.onLine ? COMMIT_WAIT_MS : 0).then(() => false),
    ])
    created.committed.catch(() => toast('Không lưu được Nhóm mới lên máy chủ.'))
    if (failed) {
      setCreating(false)
      return
    }
    toast(`Đã tạo Nhóm ${values.name}`)
    navigate(paths.group(created.id), { replace: true })
  }

  return (
    <Screen withDock>
      <TopBar title={firstGroup ? 'Tạo Nhóm đầu tiên' : 'Tạo Nhóm mới'} backTo={firstGroup ? undefined : paths.home} />
      {firstGroup && (
        <p className="pad note">Mỗi Nhóm có Quỹ, Kho cầu và Danh bạ riêng. Bạn có thể tạo thêm Nhóm sau.</p>
      )}
      <GroupForm
        initial={{
          name: '',
          myPlayerName: user.displayName ?? '',
          opening: { date: todayInVietnam(), balance: 0, shuttleCount: 0, shuttleValue: 0 },
        }}
        submitLabel="Tạo Nhóm"
        submitting={creating}
        onSubmit={create}
      />
      {deleted.length > 0 && (
        <div className="pad">
          <SectionTitle>Nhóm đã xoá</SectionTitle>
          <div role="list" aria-label="Nhóm đã xoá">
            {deleted.map((group) => (
              <DeletedGroupRow key={group.id} group={group} onRestored={(restored) => navigate(paths.group(restored.id), { replace: true })} />
            ))}
          </div>
        </div>
      )}
      {firstGroup && (
        <div className="pad">
          <LinkButton onClick={() => dataLayer.signOut()}>Đăng xuất</LinkButton>
        </div>
      )}
    </Screen>
  )
}
