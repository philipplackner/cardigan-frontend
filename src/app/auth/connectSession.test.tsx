import { createMemoryHistory } from '@tanstack/react-router'
import { waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import type { AuthMessage } from '@/core/auth/authTabs'
import {
  ann,
  answers,
  BOARDS,
  bob,
  heldAnswer,
  LOG_IN,
  LOG_OUT,
  REFRESH,
  REGISTER,
  settle,
  setupFakeBackend,
} from '@/core/auth/testing/authHandlers'
import { createInMemoryAuthTabs } from '@/core/auth/testing/createInMemoryAuthTabs'
import { signedInSession, track } from '@/core/auth/testing/sessionTestUtils'
import { createAppRouter } from '../router'
import {
  cachedQuery,
  expectAppShellShows,
  expectLogInShows,
  followLink,
  loadQuery,
  openSignedIn,
  openSignedOut,
  pressLogOut,
  probe,
  redirectOf,
  SESSION_EXPIRED,
  submitLogIn,
  submitRegister,
  urlOf,
  viewOf,
  withRedirect,
} from '../testing/authRouteUtils'
import { renderAppAt } from '../testing/renderAppAt'
import { connectSession } from './connectSession'

const backend = setupFakeBackend()

const LABELS = 'GET /labels'
const annUser = { id: ann.id, email: ann.email }
const bobUser = { id: bob.id, email: bob.email }
const bobSignedIn: AuthMessage = {
  type: 'signedIn',
  accessToken: 'bob-1',
  user: bobUser,
}

function openTwoTabs() {
  const { openTab } = createInMemoryAuthTabs()
  return { rawTab: openTab(), tabs: openTab() }
}

async function openFormWithoutCheckedSession(path: string) {
  const { rawTab, tabs } = openTwoTabs()
  backend.next(REFRESH, answers.problem(503))
  const app = renderAppAt(withRedirect(path, '/boards/1'), { tabs })
  await viewOf(app).findByRole('form')
  return { app, rawTab }
}

describe('a tab that shows a form', () => {
  // tests.md: web-auth-connect C53
  it.each<{ name: string; message: AuthMessage }>([
    {
      name: 'refreshed',
      message: { type: 'refreshed', accessToken: 'access-2', user: null },
    },
    {
      name: 'signedIn',
      message: { type: 'signedIn', accessToken: 'access-2', user: annUser },
    },
  ])(
    'opens its target when a $name message brings a token',
    async ({ message }) => {
      backend.always('GET /users/me', answers.json(ann))
      const { app, rawTab } = await openFormWithoutCheckedSession('/login')

      rawTab.post(message)

      await waitFor(() => expect(urlOf(app)).toBe('/boards/1'))
      await waitFor(() => expect(viewOf(app).anyForm()).not.toBeInTheDocument())
    },
  )

  // tests.md: web-auth-connect C62
  it('opens the target when a log in finishes after the user left the form', async () => {
    const heldLogIn = heldAnswer()
    backend.next(LOG_IN, heldLogIn.answer)
    const app = await openSignedOut(
      backend,
      withRedirect('/login', '/boards/1'),
    )
    await submitLogIn(app)
    await backend.arrived(LOG_IN)
    await app.router.navigate({
      to: '/register',
      search: { redirect: '/boards/1' },
    })
    await waitFor(() => expect(viewOf(app).registerForm()).toBeInTheDocument())

    heldLogIn.release(answers.loggedIn('access-1'))

    await waitFor(() => expect(urlOf(app)).toBe('/boards/1'))
    await waitFor(() => expect(viewOf(app).anyForm()).not.toBeInTheDocument())
  })

  // tests.md: web-auth-connect C67
  it.each(
    (['/login', '/register'] as const).flatMap((path) =>
      (['expired', 'loggedOut'] as const).map((reason) => ({ path, reason })),
    ),
  )(
    'stays on $path and forgets the expiry when the session ended as $reason',
    async ({ path, reason }) => {
      const { app, rawTab } = await openFormWithoutCheckedSession(path)
      const url = urlOf(app)
      app.queryClient.setQueryData(['/labels'], "Ann's labels")

      rawTab.post({ type: 'ended', reason })
      await settle()

      expect(urlOf(app)).toBe(url)
      expect(app.queryClient.getQueryCache().getAll()).toEqual([])
      expect(app.session.getState()).toEqual({
        status: 'signedOut',
        reason: 'none',
      })
      expect(viewOf(app).anyForm()).toBeInTheDocument()
      expect(viewOf(app).sessionExpiredBanner()).not.toBeInTheDocument()

      if (path === '/register') {
        await followLink(app, 'Log in')
        await expectLogInShows(app)
        expect(viewOf(app).sessionExpiredBanner()).not.toBeInTheDocument()
      }
    },
  )

  // tests.md: web-auth-connect C69
  it('signs in when another tab registers, and opens its own target', async () => {
    const { openTab } = createInMemoryAuthTabs()
    const first = await openSignedOut(backend, '/register', { tabs: openTab() })
    const second = await openSignedOut(
      backend,
      withRedirect('/register', '/boards/1'),
      { tabs: openTab() },
    )
    backend.next(REGISTER, answers.registered('access-9'))
    backend.next(BOARDS, answers.json([]))

    await submitRegister(first)

    await expectAppShellShows(first)
    expect(urlOf(first)).toBe('/')
    await waitFor(() => expect(urlOf(second)).toBe('/boards/1'))
    expect(backend.requestsTo(REGISTER)).toHaveLength(1)
    await probe()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-9'])
  })
})

describe('a signed-in tab', () => {
  // tests.md: web-auth-connect C54
  it('keeps its page and data when only the token is refreshed', async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    backend.next(LABELS, answers.json(["Ann's label"]))
    await loadQuery(app, '/labels')
    backend.next(REFRESH, answers.tokens('access-2'))
    backend.always(BOARDS, answers.onlyFor(['access-2']))

    await probe()
    await settle()

    expect(urlOf(app)).toBe('/?q=bug#top')
    expect(cachedQuery(app, '/labels')).toEqual(["Ann's label"])
    expect(backend.requestsTo(LABELS)).toHaveLength(1)
  })

  // tests.md: web-auth-connect C55
  it("doesn't let a running query of the ended session fill the new cache", async () => {
    const app = await openSignedIn(backend)
    const heldLabels = heldAnswer()
    backend.next(LABELS, heldLabels.answer)
    backend.next(LOG_OUT, answers.noContent())
    backend.next(LOG_IN, answers.loggedIn('bob-1', bob))
    track(loadQuery(app, '/labels'))
    await backend.arrived(LABELS)
    await pressLogOut(app)
    await submitLogIn(app, { email: bob.email })
    await viewOf(app).findByText('bob@example.com')

    heldLabels.release(answers.json(["Ann's label"]))
    await settle()

    expect(cachedQuery(app, '/labels')).toBeUndefined()
  })

  // tests.md: web-auth-connect C56
  it('leaves a page that blocks navigation', async () => {
    const app = await openSignedIn(backend)
    backend.next(LOG_OUT, answers.noContent())
    app.router.history.block({
      blockerFn: () => true,
      enableBeforeUnload: false,
    })

    await pressLogOut(app)

    await expectLogInShows(app)
    expect(urlOf(app)).toBe('/login')
  })

  // tests.md: web-auth-connect C57
  it('replaces its page in the history after a logout', async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    const entries = app.router.history.length
    backend.next(LOG_OUT, answers.noContent())

    await pressLogOut(app)
    await expectLogInShows(app)

    expect(app.router.history.length).toBe(entries)
  })

  // tests.md: web-auth-connect C57
  it('replaces its page in the history when the session expires', async () => {
    const app = await openSignedIn(backend, '/?q=bug#top')
    const entries = app.router.history.length
    backend.next(BOARDS, answers.unauthenticated())
    backend.next(REFRESH, answers.rejectedRefresh())

    track(probe())
    await expectLogInShows(app)

    expect(app.router.history.length).toBe(entries)
  })

  // tests.md: web-auth-connect C57
  it('replaces its page in the history when another user logs in', async () => {
    const { rawTab, tabs } = openTwoTabs()
    const app = await openSignedIn(backend, '/?q=bug#top', { tabs })
    const entries = app.router.history.length

    rawTab.post(bobSignedIn)
    await waitFor(() => expect(urlOf(app)).toBe('/'))

    expect(app.router.history.length).toBe(entries)
  })

  async function openUnknownUrl() {
    const { rawTab, tabs } = openTwoTabs()
    const app = await openSignedIn(backend, '/', { tabs })
    app.queryClient.setQueryData(['/labels'], "Ann's labels")
    app.router.history.push('/does-not-exist?q=bug#top')
    await waitFor(() =>
      expect(viewOf(app).navigation()).not.toBeInTheDocument(),
    )
    return { app, rawTab }
  }

  // tests.md: web-auth-connect C68
  it('leaves an unknown URL when the session expires', async () => {
    const { app, rawTab } = await openUnknownUrl()

    rawTab.post({ type: 'ended', reason: 'expired' })

    await expectLogInShows(app)
    expect(viewOf(app).sessionExpiredBanner()).toHaveTextContent(
      SESSION_EXPIRED,
    )
    expect(redirectOf(app)).toBe('/does-not-exist?q=bug#top')
    expect(cachedQuery(app, '/labels')).toBeUndefined()
  })

  // tests.md: web-auth-connect C68
  it('leaves an unknown URL when another user logs in', async () => {
    const { app, rawTab } = await openUnknownUrl()

    rawTab.post(bobSignedIn)

    expect(await viewOf(app).findByText('bob@example.com')).toBeInTheDocument()
    expect(urlOf(app)).toBe('/')
    expect(cachedQuery(app, '/labels')).toBeUndefined()
  })
})

describe('connectSession', () => {
  // tests.md: web-auth-connect C58
  it('no longer reacts after it was stopped', async () => {
    const session = await signedInSession(backend)
    const queryClient = createTestQueryClient()
    queryClient.setQueryData(['/labels'], "Ann's labels")
    const router = createAppRouter(
      queryClient,
      session,
      createMemoryHistory({ initialEntries: ['/'] }),
    )
    await router.load()
    backend.next(LOG_OUT, answers.noContent())
    const stop = connectSession({ session, router, queryClient })
    stop()

    session.logOut()
    await settle()

    expect(router.state.location.href).toBe('/')
    expect(queryClient.getQueryData(['/labels'])).toBe("Ann's labels")
  })
})
