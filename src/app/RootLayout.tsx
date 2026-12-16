import { Outlet, useRouteContext } from '@tanstack/react-router'
import { useCloseToastsOnSessionEnd } from './auth/useCloseToastsOnSessionEnd'

/** Wraps every page, also those without a session. */
export function RootLayout() {
  const { session } = useRouteContext({ from: '__root__' })
  useCloseToastsOnSessionEnd(session)
  return <Outlet />
}
