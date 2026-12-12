import { Redirect, Route, Switch } from 'wouter'
import { AuthProvider } from './app/AuthProvider'
import { useAuthState } from './app/authContext'
import { GroupsProvider } from './app/GroupsProvider'
import { MyInvitationsProvider } from './app/InvitationsProvider'
import { NotificationsProvider } from './app/NotificationsProvider'
import { PushSync } from './app/PushSync'
import { routePatterns } from './app/routes'
import { GroupShell } from './screens/GroupShell'
import { AcceptInvitationScreen } from './screens/invitations'
import { LoginScreen, SplashScreen } from './screens/LoginScreen'
import { NewGroupScreen } from './screens/NewGroupScreen'
import { NotificationsScreen, WithNotificationBell } from './screens/notifications'
import { StartScreen } from './screens/StartScreen'
import { ScrollToTop, ToastProvider, UpdatePrompt } from './ui'

export function App() {
  return (
    <ToastProvider>
      <ScrollToTop />
      <AuthProvider>
        <Root />
      </AuthProvider>
      <UpdatePrompt />
    </ToastProvider>
  )
}

/** Chưa đăng nhập thì mọi đường dẫn hiện màn hình Đăng nhập (giữ nguyên URL để vào đúng chỗ sau đó). */
function Root() {
  const user = useAuthState()
  if (user === undefined) return <SplashScreen />
  if (user === null) return <LoginScreen />
  return (
    <GroupsProvider key={user.uid} uid={user.uid}>
      <MyInvitationsProvider email={user.email}>
        <NotificationsProvider uid={user.uid}>
          <PushSync uid={user.uid} email={user.email} />
          <Switch>
            <Route path="/">
              <WithNotificationBell>
                <StartScreen />
              </WithNotificationBell>
            </Route>
            <Route path={routePatterns.newGroup} component={NewGroupScreen} />
            <Route path={routePatterns.notifications} component={NotificationsScreen} />
            <Route path={routePatterns.invitation} component={AcceptInvitationScreen} />
            <Route path={routePatterns.group}>
              <WithNotificationBell>
                <GroupShell />
              </WithNotificationBell>
            </Route>
            <Route>
              <Redirect to="/" replace />
            </Route>
          </Switch>
        </NotificationsProvider>
      </MyInvitationsProvider>
    </GroupsProvider>
  )
}
