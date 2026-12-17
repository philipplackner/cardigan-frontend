import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  ann,
  answers,
  BOARDS,
  CURRENT_USER,
  LOG_OUT,
  REFRESH,
  settle,
  setupFakeBackend,
} from '@/core/auth/testing/authHandlers'
import { App } from './App'
import { probe } from './testing/authRouteUtils'

const backend = setupFakeBackend()

// The app keeps one session per page load, so only the first test here sees these requests.
beforeEach(() => {
  backend.always(REFRESH, answers.tokens('access-1'))
  backend.always(CURRENT_USER, answers.json(ann))
})

type JsdomError = Error & { type?: string }

type JsdomGlobal = {
  jsdom: {
    virtualConsole: {
      on(event: 'jsdomError', listener: (error: JsdomError) => void): void
      off(event: 'jsdomError', listener: (error: JsdomError) => void): void
    }
  }
}

// jsdom can't reload a page. It reports each attempt as a navigation that isn't implemented.
function recordReloads() {
  const reloads: string[] = []
  const { virtualConsole } = (globalThis as unknown as JsdomGlobal).jsdom
  const listener = (error: JsdomError) => {
    if (error.type === 'not-implemented') reloads.push(error.message)
  }
  virtualConsole.on('jsdomError', listener)
  return { reloads, stop: () => virtualConsole.off('jsdomError', listener) }
}

function pageshow(persisted: boolean) {
  return new PageTransitionEvent('pageshow', { persisted })
}

describe('App', () => {
  it('renders the router at the current URL inside the toast provider', async () => {
    render(<App />)

    expect(
      await screen.findByRole('navigation', { name: 'Main' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: /notifications/i }),
    ).toBeInTheDocument()
  })

  // tests.md: web-auth-connect C71
  it('reloads a page that was restored from the cache', async () => {
    render(<App />)
    const { reloads, stop } = recordReloads()

    window.dispatchEvent(pageshow(false))
    await settle()
    const afterNormalLoad = [...reloads]
    window.dispatchEvent(pageshow(true))
    await settle()
    stop()

    expect(afterNormalLoad).toEqual([])
    expect(reloads).toHaveLength(1)
  })

  // tests.md: web-auth-connect C61
  it('connects the session, the requests and the router', async () => {
    backend.next(BOARDS, answers.json([]))
    backend.next(LOG_OUT, answers.noContent())
    render(<App />)

    expect(await screen.findByText('ann@example.com')).toBeInTheDocument()
    await probe()
    expect(backend.tokensOf(BOARDS)).toEqual(['Bearer access-1'])

    await userEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(
      await screen.findByRole('form', { name: 'Log in to Cardigan' }),
    ).toBeInTheDocument()
    await backend.arrived(LOG_OUT)
  })
})
