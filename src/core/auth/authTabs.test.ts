import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createBrowserAuthTabs,
  type AuthMessage,
  type AuthTabs,
} from './authTabs'
import { settle } from './testing/authHandlers'
import { createInMemoryAuthTabs } from './testing/createInMemoryAuthTabs'
import { deferred } from './testing/deferred'

const unsubscribers: (() => void)[] = []

afterEach(() => {
  unsubscribers.splice(0).forEach((unsubscribe) => unsubscribe())
  vi.unstubAllGlobals()
})

function record(tab: AuthTabs) {
  const messages: AuthMessage[] = []
  const unsubscribe = tab.subscribe((message) => messages.push(message))
  unsubscribers.push(unsubscribe)
  return { messages, unsubscribe }
}

function controlledTask<T>(name: string, log: string[]) {
  const { promise, resolve, reject } = deferred<T>()
  return {
    run: async (waited: boolean) => {
      log.push(`${name} starts, waited ${waited}`)
      try {
        return await promise
      } finally {
        log.push(`${name} ends`)
      }
    },
    finish: resolve,
    fail: reject,
  }
}

const versions = [
  { name: 'createBrowserAuthTabs', openTabs: () => createBrowserAuthTabs },
  {
    name: 'createInMemoryAuthTabs',
    openTabs: () => createInMemoryAuthTabs().openTab,
  },
]

describe.each(versions)('$name', ({ openTabs }) => {
  // tests.md: web-auth-connect C17
  it('runs tasks one at a time across tabs, in the order they were asked for', async () => {
    const openTab = openTabs()
    const tabA = openTab()
    const tabB = openTab()
    const log: string[] = []
    const held = controlledTask<string>('first', log)

    const first = tabA.runExclusive(held.run)
    await vi.waitFor(() => expect(log).toHaveLength(1))
    const second = tabB.runExclusive(async (waited) => {
      log.push(`second starts, waited ${waited}`)
      await settle()
      log.push('second ends')
      return 'value 2'
    })
    const third = tabA.runExclusive(async (waited) => {
      log.push(`third starts, waited ${waited}`)
      await settle()
      log.push('third ends')
      return 'value 3'
    })
    await settle()
    held.finish('value 1')
    const values = await Promise.all([first, second, third])
    const later = await tabB.runExclusive((waited) => Promise.resolve(waited))

    expect(values).toEqual(['value 1', 'value 2', 'value 3'])
    expect(log).toEqual([
      'first starts, waited false',
      'first ends',
      'second starts, waited true',
      'second ends',
      'third starts, waited true',
      'third ends',
    ])
    expect(later).toBe(false)
  })

  // tests.md: web-auth-connect C18
  it('frees the lock when a task fails', async () => {
    const openTab = openTabs()
    const tabA = openTab()
    const tabB = openTab()
    const failure = new Error('Task failed')

    await expect(tabA.runExclusive(() => Promise.reject(failure))).rejects.toBe(
      failure,
    )

    await expect(
      tabB.runExclusive(() => Promise.resolve('second ran')),
    ).resolves.toBe('second ran')
  })

  // tests.md: web-auth-connect C19
  it('delivers a message to every other tab but not to the sender', async () => {
    const openTab = openTabs()
    const tabA = openTab()
    const sender = record(tabA)
    const receiver = record(openTab())
    const unsubscribed = record(openTab())
    unsubscribed.unsubscribe()
    const sent: AuthMessage[] = [
      {
        type: 'signedIn',
        accessToken: 'access-1',
        user: {
          id: '3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43',
          email: 'ann@example.com',
        },
      },
      { type: 'refreshed', accessToken: 'access-2', user: null },
      { type: 'refreshFailed', kind: 'network' },
      { type: 'ended', reason: 'loggedOut' },
    ]

    sent.forEach((message) => tabA.post(message))
    await vi.waitFor(() => expect(receiver.messages).toHaveLength(4))
    await settle()

    expect(receiver.messages).toEqual(sent)
    expect(sender.messages).toEqual([])
    expect(unsubscribed.messages).toEqual([])
  })
})

describe('createBrowserAuthTabs only', () => {
  // tests.md: web-auth-connect C20
  it('ignores messages it does not know', async () => {
    const { messages } = record(createBrowserAuthTabs())
    const channel = new BroadcastChannel('cardigan-auth')
    unsubscribers.push(() => channel.close())

    channel.postMessage(null)
    channel.postMessage('ended')
    channel.postMessage({ type: 'newType' })
    channel.postMessage({ type: 'refreshed', user: null })
    channel.postMessage({ type: 'ended', reason: 'other' })
    channel.postMessage({ type: 'ended', reason: 'expired' })
    await vi.waitFor(() => expect(messages).not.toHaveLength(0))
    await settle()

    expect(messages).toEqual([{ type: 'ended', reason: 'expired' }])
  })

  // tests.md: web-auth-connect C21
  it('runs tasks one at a time inside the tab without Web Locks', async () => {
    vi.stubGlobal('navigator', {})
    const tab = createBrowserAuthTabs()
    const log: string[] = []
    const failure = new Error('Task failed')
    const held = controlledTask<never>('first', log)

    const first = tab.runExclusive(held.run)
    const second = controlledTask<void>('second', log)
    const third = controlledTask<void>('third', log)
    const secondCall = tab.runExclusive(second.run)
    const thirdCall = tab.runExclusive(third.run)
    await settle()
    expect(log).toEqual(['first starts, waited false'])

    held.fail(failure)
    await expect(first).rejects.toBe(failure)
    await settle()
    expect(log).toEqual([
      'first starts, waited false',
      'first ends',
      'second starts, waited true',
    ])

    second.finish()
    await secondCall
    third.finish()
    await thirdCall
    const afterSuccess = await tab.runExclusive((waited) =>
      Promise.resolve(waited),
    )
    await expect(tab.runExclusive(() => Promise.reject(failure))).rejects.toBe(
      failure,
    )
    const afterFailure = await tab.runExclusive((waited) =>
      Promise.resolve(waited),
    )

    expect(log).toEqual([
      'first starts, waited false',
      'first ends',
      'second starts, waited true',
      'second ends',
      'third starts, waited true',
      'third ends',
    ])
    expect(afterSuccess).toBe(false)
    expect(afterFailure).toBe(false)
  })
})
