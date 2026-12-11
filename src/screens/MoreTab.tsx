import { useState, type ReactNode } from 'react'
import { useLocation } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useCurrentGroup } from '../app/groupLedger'
import { paths } from '../app/routes'
import { dataLayer } from '../data'
import {
  ConfirmSheet,
  Icon,
  LinkButton,
  OptionRow,
  SectionTitle,
  Segmented,
  Tag,
  TopBar,
  useThemePreference,
  useToast,
  type IconName,
  type ThemePreference,
} from '../ui'
import { GroupList } from './GroupSwitcher'

/** Các mục của Nhóm do issue sau làm (#13 Sổ, Công nợ, Giao dịch khác, Kiểm quỹ). */
const UPCOMING: { title: string; subtitle: string; icon: IconName }[] = [
  { title: 'Sổ', subtitle: 'Toàn bộ khoản thu và chi của Quỹ', icon: 'list' },
  { title: 'Công nợ', subtitle: 'Ai còn nợ Quỹ, nợ khoản gì', icon: 'alert' },
  { title: 'Giao dịch khác', subtitle: 'Mua lưới, tài trợ…', icon: 'swap' },
  { title: 'Kiểm quỹ', subtitle: 'Đối chiếu tiền mặt thực tế', icon: 'cash' },
]

const THEME_OPTIONS: { value: ThemePreference; label: ReactNode }[] = [
  { value: 'light', label: <><Icon name="sun" />Sáng</> },
  { value: 'dark', label: <><Icon name="moon" />Tối</> },
  { value: 'system', label: <><Icon name="auto" />Hệ thống</> },
]

/** Tab Thêm: tài khoản, chuyển Nhóm, sửa Nhóm và Mở sổ, giao diện, đăng xuất. */
export function MoreTab() {
  const user = useCurrentUser()
  const { group } = useCurrentGroup()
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
        <GroupList currentGroupId={group.id} />
        <LinkButton onClick={() => navigate(paths.newGroup)}>+ Tạo Nhóm mới</LinkButton>

        <SectionTitle>{group.name}</SectionTitle>
        <OptionRow
          icon="edit"
          title="Sửa Nhóm và Mở sổ"
          subtitle="Tên Nhóm, ngày Mở sổ, Số dư mở sổ, cầu ban đầu"
          onClick={() => navigate(paths.groupSettings(group.id))}
        />
        <OptionRow
          icon="users"
          title="Danh bạ"
          subtitle="Thành viên cố định và Khách"
          onClick={() => navigate(paths.roster(group.id))}
        />
        {UPCOMING.map((item) => (
          <OptionRow key={item.title} icon={item.icon} title={item.title} subtitle={item.subtitle} disabled trailing={<Tag>Sắp có</Tag>} />
        ))}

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
