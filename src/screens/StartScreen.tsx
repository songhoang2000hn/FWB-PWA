import { Redirect } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useGroups } from '../app/groupsContext'
import { readLastGroupId } from '../app/lastGroup'
import { paths } from '../app/routes'
import { SplashScreen } from './LoginScreen'

/** Trang gốc `/`: vào thẳng Nhóm mở lần cuối, không thì Nhóm đầu tiên, chưa có Nhóm thì tạo Nhóm. */
export function StartScreen() {
  const user = useCurrentUser()
  const groups = useGroups()
  const last = readLastGroupId(user.uid)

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
  const first = groups.groups[0]
  return <Redirect to={first ? paths.group(first.id) : paths.newGroup} replace />
}
