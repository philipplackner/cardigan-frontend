import type { QueryClient } from '@tanstack/react-query'
import type { AnyRouter } from '@tanstack/react-router'
import type { Session, SessionState } from '@/core/auth/createSession'
import { redirectParam, safeRedirectPath } from './redirectTarget'

const AUTH_ROUTE_IDS = ['/login', '/register']

// The page's data is gone, so nothing may block leaving it or lead back to it.
const LEAVE_FOR_GOOD = { replace: true, ignoreBlocker: true }

function sessionIdOf(state: SessionState) {
  return state.status === 'signedIn' ? state.sessionId : null
}

/** Reacts to session changes: clears the query cache and navigates. Returns the function that stops it. */
export function connectSession({
  session,
  router,
  queryClient,
}: {
  session: Session
  router: AnyRouter
  queryClient: QueryClient
}): () => void {
  let previous = session.getState()

  function isOnAuthPage() {
    const [, , route] = router.getMatchedRoutes(router.latestLocation.pathname)
    return route !== undefined && AUTH_ROUTE_IDS.includes(route.id)
  }

  function clearCache() {
    // Not awaited: the cache must be empty before the new shell renders.
    void queryClient.cancelQueries()
    queryClient.clear()
  }

  function onEnded(reason: 'none' | 'expired') {
    clearCache()
    if (isOnAuthPage()) {
      session.forgetExpiry()
      return
    }
    const redirect =
      reason === 'expired'
        ? redirectParam(router.latestLocation.href)
        : undefined
    void router.navigate({
      to: '/login',
      search: { redirect },
      ...LEAVE_FOR_GOOD,
    })
  }

  function onSignedIn(isNewSession: boolean, wasSignedIn: boolean) {
    const onAuthPage = isOnAuthPage()
    if (!onAuthPage && !(isNewSession && wasSignedIn)) return
    const { redirect } = router.latestLocation.search as { redirect?: unknown }
    if (isNewSession) clearCache()
    void router.navigate({
      href: onAuthPage ? safeRedirectPath(redirect) : '/',
      ...LEAVE_FOR_GOOD,
    })
  }

  return session.subscribe(() => {
    const before = previous
    const now = session.getState()
    previous = now
    if (now.status === 'signedOut') {
      if (before.status === 'signedIn') onEnded(now.reason)
      return
    }
    if (now.status === 'signedIn' && now.hasToken)
      onSignedIn(
        now.sessionId !== sessionIdOf(before),
        before.status === 'signedIn',
      )
  })
}
