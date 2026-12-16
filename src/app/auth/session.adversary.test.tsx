import { createRootRouteWithContext, createRoute } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AuthMessage } from '@/core/auth/authTabs'
import {
  ann,
  answers,
  bob,
  CURRENT_USER,
  heldAnswer,
  LOG_IN,
  REFRESH,
  settle,
  setupFakeBackend,
} from '@/core/auth/testing/authHandlers'
import { createInMemoryAuthTabs } from '@/core/auth/testing/createInMemoryAuthTabs'
import { useToast } from '@/core/ui'
import {
  cachedQuery,
  expectAppShellShows,
  expectLogInShows,
  openSignedIn,
  openSignedOut,
  submitLogIn,
  urlOf,
  viewOf,
  withRedirect,
} from '../testing/authRouteUtils'
import type { RouterContext } from '../router'
import { renderAppAt, renderRouteTreeAt } from '../testing/renderAppAt'

const backend = setupFakeBackend()

const MESSAGE = "Couldn't move the card to Review."
const annUser = { id: ann.id, email: ann.email }
const bobUser = { id: bob.id, email: bob.email }

function openTwoTabs() {
  const { openTab } = createInMemoryAuthTabs()
  return { rawTab: openTab(), tabs: openTab() }
}

describe('two tabs that both send the log in form', () => {
  // adversary: web-auth-connect specs/web-session › Landing page after log in and register
  it('each open their own target page', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const first = await openSignedOut(backend, '/login', { tabs: openTab() })
    const second = await openSignedOut(
      backend,
      withRedirect('/login', '/boards/1'),
      { tabs: openTab() },
    )
    const firstLogIn = heldAnswer()
    backend.next(LOG_IN, firstLogIn.answer, answers.loggedIn('access-9'))
    await submitLogIn(first)
    await backend.arrived(LOG_IN)
    await submitLogIn(second)

    firstLogIn.release(answers.loggedIn('access-8'))
    await backend.arrived(LOG_IN, 2)
    await settle()

    expect(urlOf(second)).toBe('/boards/1')
  })
})

describe('a signed-in user', () => {
  // adversary: web-auth-connect specs/web-session › Log in and register while signed in
  it.each(['/login', '/register'])(
    'is sent to the redirect when a link inside the app opens %s',
    async (path) => {
      const app = await openSignedIn(backend)

      await act(() =>
        app.router.navigate({ href: withRedirect(path, '/boards/1') }),
      )
      await settle()

      expect(urlOf(app)).toBe('/boards/1')
      expect(viewOf(app).anyForm()).not.toBeInTheDocument()
    },
  )

  // adversary: web-auth-connect specs/web-session › Session changes reach every tab
  it.each(['loggedOut', 'expired'] as const)(
    'gives way to the next user when both messages arrive together (%s)',
    async (reason) => {
      const { rawTab, tabs } = openTwoTabs()
      const app = await openSignedIn(backend, '/', { tabs })
      app.queryClient.setQueryData(['/labels'], "Ann's labels")

      rawTab.post({ type: 'ended', reason })
      rawTab.post({ type: 'signedIn', accessToken: 'bob-1', user: bobUser })

      expect(await viewOf(app).findByText(bob.email)).toBeInTheDocument()
      await expectAppShellShows(app)
      await settle()
      expect(urlOf(app)).toBe('/')
      expect(cachedQuery(app, '/labels')).toBeUndefined()
      expect(viewOf(app).getByText(bob.email)).toBeInTheDocument()
    },
  )
})

describe('a signed-in tab on a page below the board list', () => {
  // adversary: web-auth-connect specs/web-session › Session changes reach every tab
  it('opens the board list when another user logs in', async () => {
    const root = createRootRouteWithContext<RouterContext>()({})
    const boards = createRoute({ getParentRoute: () => root, path: '/boards' })
    const board = createRoute({
      getParentRoute: () => boards,
      path: '$boardId',
    })
    const routeTree = root.addChildren([boards.addChildren([board])])
    const { rawTab, tabs } = openTwoTabs()
    const app = renderRouteTreeAt(routeTree, '/boards/1?q=bug#top', { tabs })
    act(() => {
      rawTab.post({ type: 'signedIn', accessToken: 'ann-1', user: annUser })
    })
    await settle()
    expect(urlOf(app)).toBe('/boards/1?q=bug#top')

    rawTab.post({ type: 'signedIn', accessToken: 'bob-1', user: bobUser })

    await waitFor(() => expect(urlOf(app)).toBe('/'))
  })
})

describe('a form of a session that could not be checked', () => {
  // adversary: web-auth-connect design.md › Routes and wiring, connectSession table row 3
  it('keeps loaded data when the same session gets a token', async () => {
    const { rawTab, tabs } = openTwoTabs()
    backend.next(REFRESH, answers.problem(503))
    backend.always(CURRENT_USER, answers.json(ann))
    const app = renderAppAt(withRedirect('/login', '/boards/1'), { tabs })
    await expectLogInShows(app)
    app.queryClient.setQueryData(['/labels'], "Ann's labels")

    rawTab.post({ type: 'refreshed', accessToken: 'access-2', user: null })
    await waitFor(() => expect(urlOf(app)).toBe('/boards/1'))

    expect(cachedQuery(app, '/labels')).toBe("Ann's labels")
  })
})

describe('an open toast', () => {
  function toastProbe() {
    let toast!: ReturnType<typeof useToast>
    function ToastAccess() {
      toast = useToast()
      return null
    }
    const show = () => {
      act(() => toast.show({ type: 'error', message: MESSAGE }))
      expect(screen.getByText(MESSAGE)).toBeInTheDocument()
    }
    return { children: <ToastAccess />, show }
  }

  // adversary: web-auth-connect specs/web-design-system › Toast behavior
  it('stays when a signed-out user logs in', async () => {
    const { rawTab, tabs } = openTwoTabs()
    const { children, show } = toastProbe()
    const app = await openSignedOut(backend, '/login', { tabs, children })
    show()
    const message: AuthMessage = {
      type: 'signedIn',
      accessToken: 'access-1',
      user: annUser,
    }

    rawTab.post(message)

    await viewOf(app).findByText(ann.email)
    await settle()
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
  })
})
