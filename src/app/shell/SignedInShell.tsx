import { useRouteContext } from '@tanstack/react-router'
import type { AuthSession } from '@/core/auth/SessionContext'
import { SessionProvider } from '@/core/auth/SessionProvider'
import { useSessionState } from '../auth/useSessionState'
import { AppShell } from './AppShell'

/** The app shell with the signed-in user's session. Renders nothing while nobody is signed in. */
export function SignedInShell() {
  const { session } = useRouteContext({ from: '__root__' })
  const state = useSessionState(session)
  if (state.status !== 'signedIn') return null

  const authSession: AuthSession = {
    email: state.email,
    logOut: () => session.logOut(),
  }
  // The key drops everything the last user's page still holds, such as typed text.
  return (
    <SessionProvider key={state.sessionId} session={authSession}>
      <AppShell
        account={{ email: authSession.email, onLogOut: authSession.logOut }}
      />
    </SessionProvider>
  )
}
