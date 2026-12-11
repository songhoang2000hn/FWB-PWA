import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useCurrentGroup } from '../app/groupLedger'
import { useGroups } from '../app/groupsContext'
import { paths } from '../app/routes'
import { dataLayer } from '../data'
import {
  ConfirmSheet,
  Icon,
  OptionRow,
  SectionTitle,
  Segmented,
  TopBar,
  useThemePreference,
  useToast,
  type ThemePreference,
} from '../ui'
import { splitGroups } from './groups'

const THEME_OPTIONS: { value: ThemePreference; label: ReactNode }[] = [
  { value: 'light', label: <><Icon name="sun" />Sáng</> },
  { value: 'dark', label: <><Icon name="moon" />Tối</> },
  { value: 'system', label: <><Icon name="auto" />Hệ thống</> },
]

/** Tab Thêm: tài khoản, mở màn Các Nhóm, mở trang Tính năng của Nhóm, giao diện, đăng xuất. */
export function MoreTab() {
  const user = useCurrentUser()
  const { group } = useCurrentGroup()
  const groups = useGroups()
  const groupCount = groups.status === 'ready' ? splitGroups(groups.groups).active.length : null
  const [, navigate] = useLocation()
  const toast = useToast()
  const [theme, setTheme] = useThemePreference()
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const displayName = user.displayName || user.email || 'Thủ quỹ'

  async function signOut() {
    setSigningOut(true)
    try {
      await dataLayer.signOut()
      navigate(paths.home, { replace: true })
    } catch {
      setSigningOut(false)
      setConfirmingSignOut(false)
      toast('Không đăng xuất được. Thử lại sau.')
    }
  }

  return (
    <>
      <TopBar title="Thêm" />
      <div className="pad">
        <div className="account">
          <span className="avatar" aria-hidden="true">
            {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : displayName[0]?.toUpperCase()}
          </span>
          <div className="grow">
            <b>{displayName}</b>
            {user.email && <small className="sub">{user.email} · Google</small>}
          </div>
        </div>

        <SectionTitle>Nhóm</SectionTitle>
        <OptionRow
          icon="users"
          title="Các Nhóm"
          subtitle={groupCount === null ? `Đang xem ${group.name}` : `${groupCount} Nhóm · đang xem ${group.name}`}
          onClick={() => navigate(paths.groups(group.id))}
        />
        <OptionRow
          icon="grid"
          title="Tính năng của Nhóm"
          subtitle={`Danh bạ, Sổ, Công nợ… của ${group.name}`}
          onClick={() => navigate(paths.features(group.id))}
        />

        <SectionTitle>Giao diện</SectionTitle>
        <Segmented label="Giao diện" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
        <p className="note">Hệ thống: tự đổi theo cài đặt sáng hoặc tối của điện thoại.</p>

        <div style={{ marginTop: 12 }}>
          <OptionRow icon="logout" title="Đăng xuất" danger trailing={null} onClick={() => setConfirmingSignOut(true)} />
        </div>
      </div>
      <ConfirmSheet
        open={confirmingSignOut}
        title="Đăng xuất?"
        message={`Dữ liệu vẫn được lưu trên máy chủ. Đăng nhập lại bằng ${user.email ?? 'tài khoản Google này'} để tiếp tục.`}
        confirmLabel="Đăng xuất"
        busy={signingOut}
        onConfirm={signOut}
        onCancel={() => setConfirmingSignOut(false)}
      />
    </>
  )
}
