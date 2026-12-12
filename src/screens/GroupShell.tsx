import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react'
import { Link, Redirect, Route, Switch, useLocation, useParams } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useGroups } from '../app/groupsContext'
import { CurrentGroupContext, useCanWrite, useGroupLedger, type CurrentGroup } from '../app/groupLedger'
import { GroupAccessProvider } from '../app/InvitationsProvider'
import { forgetLastGroupId, rememberLastGroupId } from '../app/lastGroup'
import { GROUP_TABS, groupRoute, paths } from '../app/routes'
import { groupRole } from '../domain'
import { Icon, Screen, Spinner, TopBar, useToast } from '../ui'
import { AccountsScreen } from './accounts'
import { GroupSettingsScreen } from './GroupSettingsScreen'
import { DebtsScreen } from './debts'
import { FeaturesScreen } from './features'
import { FundQrScreen } from './fundQr'
import { GroupsScreen } from './groups'
import { StartPage } from './invitations'
import { AdjustmentScreen, CashCountScreen, LedgerScreen, OtherTransactionFormScreen, OtherTransactionsScreen } from './fund'
import { MonthlyFeesTab } from './monthlyFees'
import { MoreTab } from './MoreTab'
import { OverviewTab } from './overview'
import { PlayerScreen, RosterScreen } from './roster'
import { SessionFormScreen, SessionScreen, SessionsTab } from './sessions'
import { ShuttlePurchaseScreen, ShuttleStockTab } from './shuttleStock'

const MAX_RETRIES = 5
const RETRY_DELAY_MS = 1000

/**
 * Khung của một Nhóm (`/groups/:groupId/...`): tải dữ liệu gốc và trạng thái sổ một lần cho mọi tab,
 * nhớ Nhóm mở lần cuối, hiện thanh tab dưới. Màn hình mới của Nhóm thêm route vào `Switch` dưới đây
 * và lấy dữ liệu bằng `useCurrentGroup()`.
 */
export function GroupShell() {
  const { groupId } = useParams<{ groupId: string }>()
  const user = useCurrentUser()
  const groups = useGroups()
  const [, navigate] = useLocation()
  const toast = useToast()
  const [retry, setRetry] = useState({ groupId, attempt: 0 })
  const attempt = retry.groupId === groupId ? retry.attempt : 0
  const state = useGroupLedger(groupId, attempt)

  // Nhóm vừa tạo trên máy này có thể chưa lên tới server khi bắt đầu theo dõi, nên Security Rules
  // từ chối. Nếu Nhóm có trong danh sách Nhóm của Thủ quỹ thì thử theo dõi lại vài lần.
  const known = groups.status === 'ready' && groups.groups.some((group) => group.id === groupId)
  const retrying = state.status === 'error' && (groups.status === 'loading' || (known && attempt < MAX_RETRIES))
  useEffect(() => {
    if (!retrying || !known) return
    const timer = setTimeout(() => setRetry({ groupId, attempt: attempt + 1 }), RETRY_DELAY_MS)
    return () => clearTimeout(timer)
  }, [retrying, known, groupId, attempt])

  // Nhóm đã xoá (Xoá Nhóm, xoá mềm) không xem hay sửa được cho tới khi Khôi phục, kể cả với Người xem: quên Nhóm
  // mở lần cuối rồi về màn bắt đầu kèm thông báo.
  const deleted = state.status === 'ready' && state.group.deletedAt !== undefined
  // Vai trò của Tài khoản trong Nhóm: Thủ quỹ hay Người xem (ADR 0010). Không có vai trò (bộ nhớ đệm còn Nhóm đã bị
  // Huỷ liên kết) thì coi như không mở được.
  const role = state.status === 'ready' ? groupRole(state.group, user.uid) : null
  const unavailable = (state.status === 'error' && !retrying) || (state.status === 'ready' && role === null)
  const current = useMemo<CurrentGroup | null>(() => (state.status === 'ready' && role ? { ...state, role } : null), [state, role])

  useEffect(() => {
    if (current && !deleted) rememberLastGroupId(user.uid, groupId)
    if (unavailable || deleted) forgetLastGroupId(user.uid, groupId)
  }, [current, unavailable, deleted, user.uid, groupId])

  useEffect(() => {
    if (!deleted) return
    toast('Nhóm này đã bị xoá')
    navigate(paths.home, { replace: true })
  }, [deleted, toast, navigate])

  if (unavailable) return <StartPage unavailable />

  if (!current || retrying || deleted) {
    return (
      <Screen withTabs>
        <TopBar title="" />
        <div className="center full-height">
          <Spinner large label="Đang tải sổ của Nhóm" />
        </div>
        <TabBar groupId={groupId} />
      </Screen>
    )
  }

  return (
    <CurrentGroupContext.Provider value={current}>
      <GroupAccessProvider groupId={groupId} uid={user.uid} enabled={current.role === 'treasurer'}>
        <Switch>
          <Route path={groupRoute('features')} component={FeaturesScreen} />
          <Route path={groupRoute('settings')} component={treasurerOnly(GroupSettingsScreen)} />
          <Route path={groupRoute('accounts')} component={treasurerOnly(AccountsScreen)} />
          <Route path={groupRoute('groups')} component={GroupsScreen} />
          <Route path={groupRoute('qr')} component={FundQrScreen} />
          <Route path={groupRoute('roster')} component={RosterScreen} />
          <Route path={groupRoute('roster', ':playerId')} component={PlayerScreen} />
          <Route path={groupRoute('sessions', 'new')} component={treasurerOnly(SessionFormScreen)} />
          <Route path={groupRoute('sessions', ':sessionId', 'edit')} component={treasurerOnly(SessionFormScreen)} />
          <Route path={groupRoute('sessions', ':sessionId')} component={SessionScreen} />
          <Route path={groupRoute('shuttle-stock', 'purchases', 'new')} component={treasurerOnly(ShuttlePurchaseScreen)} />
          <Route path={groupRoute('shuttle-stock', 'purchases', ':purchaseId')} component={treasurerOnly(ShuttlePurchaseScreen)} />
          <Route path={groupRoute('ledger')} component={LedgerScreen} />
          <Route path={groupRoute('debts')} component={DebtsScreen} />
          <Route path={groupRoute('other-transactions')} component={OtherTransactionsScreen} />
          <Route path={groupRoute('other-transactions', 'new')} component={treasurerOnly(OtherTransactionFormScreen)} />
          <Route path={groupRoute('other-transactions', ':transactionId')} component={treasurerOnly(OtherTransactionFormScreen)} />
          <Route path={groupRoute('cash-count')} component={treasurerOnly(CashCountScreen)} />
          <Route path={groupRoute('cash-count', 'adjustments', ':adjustmentId')} component={treasurerOnly(AdjustmentScreen)} />
          <Route path={groupRoute('')}>
            <TabScreen groupId={groupId}>
              <OverviewTab />
            </TabScreen>
          </Route>
          <Route path={groupRoute('sessions')}>
            <TabScreen groupId={groupId}>
              <SessionsTab />
            </TabScreen>
          </Route>
          <Route path={groupRoute('monthly-fees')}>
            <TabScreen groupId={groupId}>
              <MonthlyFeesTab />
            </TabScreen>
          </Route>
          <Route path={groupRoute('shuttle-stock')}>
            <TabScreen groupId={groupId}>
              <ShuttleStockTab />
            </TabScreen>
          </Route>
          <Route path={groupRoute('more')}>
            <TabScreen groupId={groupId}>
              <MoreTab />
            </TabScreen>
          </Route>
          <Route>
            <Redirect to={paths.group(groupId)} replace />
          </Route>
        </Switch>
      </GroupAccessProvider>
    </CurrentGroupContext.Provider>
  )
}

function TabScreen({ groupId, children }: { groupId: string; children: ReactNode }) {
  return (
    <Screen withTabs>
      {children}
      <TabBar groupId={groupId} />
    </Screen>
  )
}

/** Thanh tab dưới cùng của một Nhóm. */
function TabBar({ groupId }: { groupId: string }) {
  const [location] = useLocation()
  return (
    <nav className="tabbar" aria-label="Các mục của Nhóm">
      <ul>
        {GROUP_TABS.map((tab) => {
          const href = paths.group(groupId, tab.segment)
          return (
            <li key={tab.segment}>
              <Link href={href} aria-current={location === href ? 'page' : undefined}>
                <Icon name={tab.icon} />
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/**
 * Trang chỉ Thủ quỹ mở được (form thêm, sửa, xoá; Kiểm quỹ; Sửa Nhóm; Tài khoản liên kết). Người xem mở link tới
 * trang này thì về Tổng quan: Người xem không ghi được gì (ADR 0010).
 */
const treasurerPages = new Map<ComponentType, ComponentType>()
function treasurerOnly(Page: ComponentType): ComponentType {
  let guarded = treasurerPages.get(Page)
  if (!guarded) {
    guarded = function TreasurerOnly() {
      const canWrite = useCanWrite()
      const { groupId } = useParams<{ groupId: string }>()
      return canWrite ? <Page /> : <Redirect to={paths.group(groupId)} replace />
    }
    treasurerPages.set(Page, guarded)
  }
  return guarded
}
