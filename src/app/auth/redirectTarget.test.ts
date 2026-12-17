import { describe, expect, it } from 'vitest'
import { redirectParam, safeRedirectPath } from './redirectTarget'

describe('safeRedirectPath', () => {
  // tests.md: web-auth-connect C01
  it.each([
    ['/', '/'],
    ['/?q=bug#top', '/?q=bug#top'],
    ['/boards/1?q=a%20b&label=x#top', '/boards/1?q=a%20b&label=x#top'],
    ['/boards/../labels', '/labels'],
    ['/boards/ü', '/boards/%C3%BC'],
    ['/login-help', '/login-help'],
    ['/login/help', '/login/help'],
    ['/boards/1?next=//evil.example', '/boards/1?next=//evil.example'],
  ])('resolves %j to %j', (value, expected) => {
    expect(safeRedirectPath(value)).toBe(expected)
  })

  // tests.md: web-auth-connect C02
  it.each(['//', '/\\', '//[', ''])(
    'opens the board list for %j, which has no valid target',
    (value) => {
      expect(safeRedirectPath(value)).toBe('/')
    },
  )

  // tests.md: web-auth-connect C03
  it.each([
    '/\n/evil.example',
    '/\r/evil.example',
    '///evil.example',
    '/\\/evil.example',
    '/boards/..//evil.example',
    '//app.invalid/boards',
    '//user@app.invalid/boards',
    ' //evil.example',
    ' /boards/1',
  ])('refuses %j', (value) => {
    expect(safeRedirectPath(value)).toBe('/')
  })

  // tests.md: web-auth-connect C04
  it.each(['/./login', '/boards/../register', '/login//', '/register?x=1#y'])(
    'refuses the auth page %j',
    (value) => {
      expect(safeRedirectPath(value)).toBe('/')
    },
  )

  // tests.md: web-auth-connect C05
  it.each([
    { value: undefined },
    { value: null },
    { value: 1 },
    { value: true },
    { value: ['/boards/1'] },
    { value: {} },
  ])('opens the board list for $value, which is no string', ({ value }) => {
    expect(safeRedirectPath(value)).toBe('/')
  })
})

describe('redirectParam', () => {
  // tests.md: web-auth-connect C06
  it.each([
    '/',
    '/login',
    '/register?redirect=%2Fboards%2F1',
    '//evil.example',
  ])('leaves %j out', (href) => {
    expect(redirectParam(href)).toBeUndefined()
  })

  // tests.md: web-auth-connect C06
  it.each(['/?q=bug', '/#top', '/boards/1?q=bug#top'])('keeps %j', (href) => {
    expect(redirectParam(href)).toBe(href)
  })
})
