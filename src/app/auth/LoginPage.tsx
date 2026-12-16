import { getRouteApi, Link } from '@tanstack/react-router'
import { createAuthActions, LoginRoot } from '@/features/auth'
import { useSessionState } from './useSessionState'

const route = getRouteApi('/login')

export function LoginPage() {
  const { session } = route.useRouteContext()
  const { redirect } = route.useSearch()
  const state = useSessionState(session)
  const { logIn } = createAuthActions(session)
  return (
    <LoginRoot
      logIn={logIn}
      // connectSession navigates, also when the user has left the form or logs in in another tab.
      onLoggedIn={() => {}}
      isSessionExpired={
        state.status === 'signedOut' && state.reason === 'expired'
      }
      renderRegisterLink={(label) => (
        <Link to="/register" search={{ redirect }}>
          {label}
        </Link>
      )}
    />
  )
}
