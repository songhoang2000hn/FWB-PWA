import { useEffect, useState, type ReactNode } from 'react'
import { Link, Redirect, Route, Switch, useLocation, useParams } from 'wouter'
import { useCurrentUser } from '../app/authContext'
import { useGroups } from '../app/groupsContext'
import { CurrentGroupContext, useGroupLedger } from '../app/groupLedger'
import { forgetLastGroupId, rememberLastGroupId } from '../app/lastGroup'
import { GROUP_TABS, groupRoute, paths } from '../app/routes'
import { Button, Icon, Screen, SectionTitle, Spinner, TopBar, useToast } from '../ui'
import { GroupSettingsScreen } from './GroupSettingsScreen'
import { DebtsScreen } from './debts'
import { FeaturesScreen } from './features'
import { FundQrScreen } from './fundQr'
import { GroupList, GroupsScreen } from './groups'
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

  // Nhóm đã xoá (Xoá Nhóm, xoá mềm) không xem hay sửa được cho tới khi Khôi phục: quên Nhóm mở lần cuối
  // rồi về màn bắt đầu kèm thông báo.
  const deleted = state.status === 'ready' && state.group.deletedAt !== undefined

  useEffect(() => {
    if (state.status === 'ready' && !deleted) rememberLastGroupId(user.uid, groupId)
    if ((state.status === 'error' && !retrying) || deleted) forgetLastGroupId(user.uid, groupId)
  }, [state.status, retrying, deleted, user.uid, groupId])

  useEffect(() => {
    if (!deleted) return
    toast('Nhóm này đã bị xoá')
    navigate(paths.home, { replace: true })
  }, [deleted, toast, navigate])

  if (state.status === 'loading' || retrying || deleted) {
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

  if (state.status === 'error') return <GroupUnavailable />

  return (
    <CurrentGroupContext.Provider value={state}>
      <Switch>
        <Route path={groupRoute('features')} component={FeaturesScreen} />
        <Route path={groupRoute('settings')} component={GroupSettingsScreen} />
        <Route path={groupRoute('groups')} component={GroupsScreen} />
        <Route path={groupRoute('qr')} component={FundQrScreen} />
        <Route path={groupRoute('roster')} component={RosterScreen} />
        <Route path={groupRoute('roster', ':playerId')} component={PlayerScreen} />
        <Route path={groupRoute('sessions', 'new')} component={SessionFormScreen} />
        <Route path={groupRoute('sessions', ':sessionId', 'edit')} component={SessionFormScreen} />
        <Route path={groupRoute('sessions', ':sessionId')} component={SessionScreen} />
        <Route path={groupRoute('shuttle-stock', 'purchases', 'new')} component={ShuttlePurchaseScreen} />
        <Route path={groupRoute('shuttle-stock', 'purchases', ':purchaseId')} component={ShuttlePurchaseScreen} />
        <Route path={groupRoute('ledger')} component={LedgerScreen} />
        <Route path={groupRoute('debts')} component={DebtsScreen} />
        <Route path={groupRoute('other-transactions')} component={OtherTransactionsScreen} />
        <Route path={groupRoute('other-transactions', 'new')} component={OtherTransactionFormScreen} />
        <Route path={groupRoute('other-transactions', ':transactionId')} component={OtherTransactionFormScreen} />
        <Route path={groupRoute('cash-count')} component={CashCountScreen} />
        <Route path={groupRoute('cash-count', 'adjustments', ':adjustmentId')} component={AdjustmentScreen} />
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

/** Nhóm không mở được (đã bị xoá, không phải của tài khoản này, link sai...). */
function GroupUnavailable() {
  const [, navigate] = useLocation()
  return (
    <Screen>
      <TopBar title="Không mở được Nhóm" />
      <div className="pad">
        <p>Nhóm này không tồn tại hoặc không thuộc tài khoản của bạn.</p>
        <SectionTitle>Nhóm của bạn</SectionTitle>
        <GroupList />
        <Button full icon="plus" onClick={() => navigate(paths.newGroup)} className="dashed">
          Tạo Nhóm mới
        </Button>
      </div>
    </Screen>
  )
}
