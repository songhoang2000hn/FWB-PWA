import { Redirect, Route, Switch } from 'wouter'
import { AuthProvider } from './app/AuthProvider'
import { useAuthState } from './app/authContext'
import { GroupsProvider } from './app/GroupsProvider'
import { routePatterns } from './app/routes'
import { GroupShell } from './screens/GroupShell'
import { LoginScreen, SplashScreen } from './screens/LoginScreen'
import { NewGroupScreen } from './screens/NewGroupScreen'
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
    <GroupsProvider key={user.uid} ownerId={user.uid}>
      <Switch>
        <Route path="/" component={StartScreen} />
        <Route path={routePatterns.newGroup} component={NewGroupScreen} />
        <Route path={routePatterns.group} component={GroupShell} />
        <Route>
          <Redirect to="/" replace />
        </Route>
      </Switch>
    </GroupsProvider>
  )
}
