import { useEffect, useState } from 'react'
import { Redirect } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useGroups } from '../app/groupsContext'
import { isGroupGone, readLastGroupId } from '../app/lastGroup'
import { paths } from '../app/routes'
import { splitGroups } from './groups'
import { StartPage } from './invitations'
import { SplashScreen } from './LoginScreen'

/** Chờ server tối đa chừng này trước khi kết luận "không còn Nhóm đang dùng" từ bộ nhớ đệm. */
const SERVER_WAIT_MS = 4000

/**
 * Trang gốc `/`: vào thẳng Nhóm mở lần cuối, không thì Nhóm đang dùng đầu tiên (của mình hoặc mình là Người xem),
 * không còn Nhóm nào thì hiện màn bắt đầu (Lời mời đang chờ, Tạo Nhóm). Nhóm mở lần cuối đã bị xoá hoặc không còn
 * quyền vào thì khung Nhóm quên nó rồi quay về đây.
 */
export function StartScreen() {
  const user = useCurrentUser()
  const groups = useGroups()
  const last = readLastGroupId(user.uid)
  const [waited, setWaited] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setWaited(true), SERVER_WAIT_MS)
    return () => clearTimeout(timer)
  }, [])

  // Không chờ danh sách Nhóm: mở được ngay cả khi mạng yếu.
  if (last) return <Redirect to={paths.group(last)} replace />
  if (groups.status === 'loading') return <SplashScreen />
  if (groups.status === 'error') {
    return (
      <main className="center full-height">
        <p>Không tải được danh sách Nhóm.</p>
        <p className="note">{groups.error.message}</p>
      </main>
    )
  }
  const first = splitGroups(groups.groups).active.find((group) => !isGroupGone(group.id))
  // Bộ nhớ đệm có thể mới chỉ có Nhóm vừa bị xoá: có mạng thì chờ server một lúc rồi mới sang tạo Nhóm.
  if (!first && groups.fromCache && navigator.onLine && !waited) return <SplashScreen />
  return first ? <Redirect to={paths.group(first.id)} replace /> : <StartPage />
}
