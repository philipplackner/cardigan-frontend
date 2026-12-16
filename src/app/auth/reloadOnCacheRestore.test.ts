import { describe, expect, it, vi } from 'vitest'
import { reloadOnCacheRestore } from './reloadOnCacheRestore'

function pageshow(persisted: boolean) {
  return Object.assign(new Event('pageshow'), { persisted })
}

describe('reloadOnCacheRestore', () => {
  // tests.md: web-auth-connect C07
  it('reloads only a page that comes from the cache', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    reloadOnCacheRestore(target, reload)

    target.dispatchEvent(pageshow(false))
    expect(reload).not.toHaveBeenCalled()

    target.dispatchEvent(pageshow(true))
    expect(reload).toHaveBeenCalledOnce()
  })

  // tests.md: web-auth-connect C08
  it('does nothing after it was stopped', () => {
    const target = new EventTarget()
    const reload = vi.fn()
    const stop = reloadOnCacheRestore(target, reload)
    stop()

    target.dispatchEvent(pageshow(true))

    expect(reload).not.toHaveBeenCalled()
  })
})
