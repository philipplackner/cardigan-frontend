import { QueryClientProvider } from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
  type AnyRoute,
  type AnyRouter,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import type { AuthTabs } from '@/core/auth/authTabs'
import { createSession } from '@/core/auth/createSession'
import { installSession } from '@/core/auth/currentSession'
import { createInMemoryAuthTabs } from '@/core/auth/testing/createInMemoryAuthTabs'
import { ToastProvider } from '@/core/ui'
import { connectSession } from '../auth/connectSession'
import { createAppRouter, routerDefaults } from '../router'

type RenderAppOptions = {
  /** The browser tab the app runs in. Defaults to the only tab of its own browser. */
  tabs?: AuthTabs
  /** Rendered next to the router inside the `ToastProvider`. */
  children?: ReactNode
}

const openApps = new Set<() => void>()

afterEach(() => {
  openApps.forEach((close) => close())
})

function openTabWithSession(tabs = createInMemoryAuthTabs().openTab()) {
  const queryClient = createTestQueryClient()
  const session = createSession({ tabs })
  installSession(session)
  return { queryClient, session }
}

function renderRouter(
  router: AnyRouter,
  { queryClient, session }: ReturnType<typeof openTabWithSession>,
  children: ReactNode,
) {
  const disconnect = connectSession({ session, router, queryClient })
  const result = render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider closeLabel="Close">
        <RouterProvider router={router} />
        {children}
      </ToastProvider>
    </QueryClientProvider>,
  )
  const close = () => {
    openApps.delete(close)
    result.unmount()
    disconnect()
    session.dispose()
  }
  openApps.add(close)
  return { ...result, close }
}

/**
 * Renders the whole app router at [path] with a memory history, a fresh QueryClient and a new
 * session, which is installed for `requestJson`. `close` unmounts the app and stops its session.
 * Two calls are two browser tabs when their `tabs` come from one `createInMemoryAuthTabs()`.
 */
export function renderAppAt(path: string, options: RenderAppOptions = {}) {
  const tab = openTabWithSession(options.tabs)
  const router = createAppRouter(
    tab.queryClient,
    tab.session,
    createMemoryHistory({ initialEntries: [path] }),
  )
  return { router, ...tab, ...renderRouter(router, tab, options.children) }
}

/**
 * Like [renderAppAt], but with a test-only [routeTree], for routes that must not exist in the app,
 * such as one that throws.
 */
export function renderRouteTreeAt(
  routeTree: AnyRoute,
  path: string,
  options: RenderAppOptions = {},
) {
  const tab = openTabWithSession(options.tabs)
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: tab,
    ...routerDefaults,
  })
  return { router, ...tab, ...renderRouter(router, tab, options.children) }
}
