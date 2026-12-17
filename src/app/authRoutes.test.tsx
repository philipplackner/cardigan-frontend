import { useQuery } from '@tanstack/react-query'
import { createRootRouteWithContext, createRoute } from '@tanstack/react-router'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { requestJson } from '@/core/api/httpClient'
import type { AuthMessage, AuthTabs } from '@/core/auth/authTabs'
import {
  ann,
  answers,
  BOARDS,
  bob,
  LOG_IN,
  LOG_OUT,
  REFRESH,
  REGISTER,
  settle,
  setupFakeBackend,
} from '@/core/auth/testing/authHandlers'
import { createInMemoryAuthTabs } from '@/core/auth/testing/createInMemoryAuthTabs'
import { useToast } from '@/core/ui'
import type { RouterContext } from './router'
import { Route as realRoot } from './routes/__root'
import { Route as realShell } from './routes/_authenticated'
import {
  answerSignedInPageLoad,
  expectAppShellShows,
  expectLogInShows,
  followLink,
  GENERAL_FAILURE,
  openSignedIn,
  openSignedOut,
  pressLogOut,
  redirectOf,
  submitLogIn,
  submitRegister,
  urlOf,
  viewOf,
  waitForSignedIn,
  withRedirect,
} from './testing/authRouteUtils'
import { renderAppAt, renderRouteTreeAt } from './testing/renderAppAt'

const backend = setupFakeBackend()

const annUser = { id: ann.id, email: ann.email }
const bobSignedIn: AuthMessage = {
  type: 'signedIn',
  accessToken: 'bob-1',
  user: { id: bob.id, email: bob.email },
}

describe('the auth pages', () => {
  // tests.md: web-auth-connect C12
  it.each<{ name: string; headers: Record<string, string> }>([
    { name: 'no Retry-After', headers: {} },
    { name: 'Retry-After 0', headers: { 'retry-after': '0' } },
  ])('show the general banner for a 429 with $name', async ({ headers }) => {
    backend.next(REGISTER, answers.problem(429, 'RATE_LIMITED', { headers }))
    const app = await openSignedOut(backend, '/register')

    await submitRegister(app)

    expect(await viewOf(app).findByRole('alert')).toHaveTextContent(
      GENERAL_FAILURE,
    )
  })

  // tests.md: web-auth-connect C59
  it.each(
    [
      'redirect=123',
      'redirect=true',
      'redirect=/boards/1&redirect=/boards/2',
    ].flatMap((query) =>
      ['/login', '/register'].map((path) => ({ path, query })),
    ),
  )('open the board list from $path?$query', async ({ path, query }) => {
    backend.always(LOG_IN, answers.loggedIn('access-9'))
    backend.always(REGISTER, answers.registered('access-9'))
    const app = await openSignedOut(backend, `${path}?${query}`)

    if (path === '/login') await submitLogIn(app)
    else await submitRegister(app)

    await waitFor(() => expect(urlOf(app)).toBe('/'))
  })

  // tests.md: web-auth-connect C60
  it('keep the redirect on the way from register to log in', async () => {
    const app = await openSignedOut(
      backend,
      withRedirect('/register', '/boards/1?q=bug#top'),
    )

    await followLink(app, 'Log in')

    await expectLogInShows(app)
    expect(redirectOf(app)).toBe('/boards/1?q=bug#top')
  })
})

describe('the signed-in shell', () => {
  function BoardsPage() {
    const { data } = useQuery({
      queryKey: ['boards'],
      queryFn: () => requestJson('GET', '/boards', z.array(z.string())),
    })
    return (
      <>
        <p>{data?.join(', ')}</p>
        <input aria-label="Note" />
      </>
    )
  }

  function routeTreeWithBoardsPage() {
    const root = createRootRouteWithContext<RouterContext>()({
      component: realRoot.options.component,
      notFoundComponent: realRoot.options.notFoundComponent,
    })
    const shell = createRoute({
      getParentRoute: () => root,
      id: '_authenticated',
      component: realShell.options.component,
      beforeLoad: async (options): Promise<void> => {
        const guard = realShell.options.beforeLoad as unknown as
          ((options: unknown) => unknown) | undefined
        await guard?.(options)
      },
    })
    const index = createRoute({
      getParentRoute: () => shell,
      path: '/',
      component: BoardsPage,
    })
    return root.addChildren([shell.addChildren([index])])
  }

  // tests.md: web-auth-connect C72
  it("builds the page anew when another user's session starts at the same URL", async () => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    backend.always(BOARDS, (request) =>
      answers.json([
        request.authorization === 'Bearer bob-1'
          ? "Bob's board"
          : "Ann's board",
      ])(request),
    )
    answerSignedInPageLoad(backend)
    const app = renderRouteTreeAt(routeTreeWithBoardsPage(), '/', {
      tabs: openTab(),
    })
    await viewOf(app).findByText("Ann's board")
    await waitForSignedIn(app, backend)
    const user = userEvent.setup()
    await user.type(viewOf(app).getByLabelText('Note'), 'Typed by Ann')

    rawTab.post(bobSignedIn)

    expect(await viewOf(app).findByText("Bob's board")).toBeInTheDocument()
    expect(viewOf(app).queryByText("Ann's board")).not.toBeInTheDocument()
    expect(viewOf(app).getByLabelText('Note')).toHaveValue('')
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer bob-1'])
  })
})

describe('an open toast', () => {
  const MESSAGE = "Couldn't move the card to Review."

  async function openWithToast(
    tabs?: AuthTabs,
    { withoutToken = false }: { withoutToken?: boolean } = {},
  ) {
    let toast!: ReturnType<typeof useToast>
    function ToastAccess() {
      toast = useToast()
      return null
    }
    const options = { tabs, children: <ToastAccess /> }
    let app: ReturnType<typeof renderAppAt>
    if (withoutToken) {
      backend.next(REFRESH, answers.problem(503))
      app = renderAppAt('/', options)
      await expectAppShellShows(app)
    } else {
      app = await openSignedIn(backend, '/', options)
    }
    act(() => toast.show({ type: 'error', message: MESSAGE }))
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
    return app
  }

  // tests.md: web-auth-connect C74
  it('closes when the user logs out', async () => {
    backend.next(LOG_OUT, answers.noContent())
    const app = await openWithToast()

    await pressLogOut(app)

    await waitFor(() =>
      expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument(),
    )
  })

  // tests.md: web-auth-connect C74
  it.each<{ name: string; message: AuthMessage }>([
    {
      name: 'the session expires',
      message: { type: 'ended', reason: 'expired' },
    },
    { name: 'another user logs in', message: bobSignedIn },
  ])('closes when $name', async ({ message }) => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    await openWithToast(openTab())

    rawTab.post(message)

    await waitFor(() =>
      expect(screen.queryByText(MESSAGE)).not.toBeInTheDocument(),
    )
  })

  // tests.md: web-auth-connect C74
  it.each<{ name: string; message: AuthMessage; withoutToken?: boolean }>([
    {
      name: 'the same user logs in again',
      message: { type: 'signedIn', accessToken: 'access-5', user: annUser },
    },
    {
      name: 'the token is refreshed',
      message: { type: 'refreshed', accessToken: 'access-5', user: null },
    },
    {
      name: 'a refresh brings the missing token and the email',
      message: { type: 'refreshed', accessToken: 'access-5', user: annUser },
      withoutToken: true,
    },
  ])('stays when $name', async ({ message, withoutToken }) => {
    const { openTab } = createInMemoryAuthTabs()
    const rawTab = openTab()
    const app = await openWithToast(openTab(), { withoutToken })
    backend.next(BOARDS, answers.json([]))

    rawTab.post(message)
    await viewOf(app).findByText(ann.email)
    await settle()
    await app.session.fetchWithAuth('http://api.test/api/v1/boards', {})

    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-5'])
    expect(screen.getByText(MESSAGE)).toBeInTheDocument()
  })
})
