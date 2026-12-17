import type { QueryClient } from '@tanstack/react-query'
import { createRouter, type RouterHistory } from '@tanstack/react-router'
import type { Session } from '@/core/auth/createSession'
import { BlankPage } from './BlankPage'
import { routeTree } from './routeTree.gen'

export type RouterContext = {
  queryClient: QueryClient
  session: Session
}

/** Router options shared by the app router and test routers built from other route trees. */
export const routerDefaults = {
  defaultPreload: 'intent',
  // TanStack Query decides freshness, so the router must not cache loader results itself.
  defaultPreloadStaleTime: 0,
  defaultPendingComponent: BlankPage,
  defaultErrorComponent: BlankPage,
} as const

/** Creates the app router. Tests pass a memory history, a fresh QueryClient and their own session. */
export function createAppRouter(
  queryClient: QueryClient,
  session: Session,
  history?: RouterHistory,
) {
  return createRouter({
    routeTree,
    history,
    context: { queryClient, session },
    ...routerDefaults,
  })
}

declare module '@tanstack/react-router' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- augmentation needs an interface
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }
}
