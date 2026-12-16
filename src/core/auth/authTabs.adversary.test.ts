import { describe, expect, it, vi } from 'vitest'
import { createBrowserAuthTabs, type AuthMessage } from './authTabs'

describe('createBrowserAuthTabs', () => {
  // adversary: web-auth-connect design.md › Tabs, subscribe
  it('keeps delivering to a second listener after the first one left', async () => {
    const tab = createBrowserAuthTabs()
    const otherTab = createBrowserAuthTabs()
    const received: AuthMessage[] = []
    const unsubscribeFirst = tab.subscribe(() => {})
    const unsubscribeSecond = tab.subscribe((message) => received.push(message))
    unsubscribeFirst()

    otherTab.post({ type: 'ended', reason: 'loggedOut' })
    await vi.waitFor(() => expect(received).not.toHaveLength(0))
    unsubscribeSecond()

    expect(received).toEqual([{ type: 'ended', reason: 'loggedOut' }])
  })
})
