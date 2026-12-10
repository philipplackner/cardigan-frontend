import { loadEnv } from 'vite'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseApiBaseUrl } from './config'

function errorOf(action: () => unknown): unknown {
  try {
    action()
  } catch (error) {
    return error
  }
  throw new Error('Expected an error')
}

describe('parseApiBaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // tests.md: web-api-client C13
  it.each([
    { env: { VITE_API_BASE_URL: '/a' }, expected: '/a' },
    { env: { VITE_API_BASE_URL: '/api/v1' }, expected: '/api/v1' },
    { env: { VITE_API_BASE_URL: '/api/v1/' }, expected: '/api/v1' },
    {
      env: { MODE: 'production', VITE_API_BASE_URL: '/a' },
      expected: '/a',
    },
    {
      env: { MODE: 'production', VITE_API_BASE_URL: '/api/v1/' },
      expected: '/api/v1',
    },
    {
      env: { MODE: 'test', VITE_API_BASE_URL: 'http://api.test/api/v1' },
      expected: 'http://api.test/api/v1',
    },
    {
      env: {
        MODE: 'test',
        VITE_API_BASE_URL: 'https://cardigan.example/api/v1/',
      },
      expected: 'https://cardigan.example/api/v1',
    },
  ])('accepts $env', ({ env, expected }) => {
    expect(parseApiBaseUrl(env)).toBe(expected)
  })

  // tests.md: web-api-client C14
  it.each([
    { name: 'no value', env: {} },
    { name: 'undefined', env: { VITE_API_BASE_URL: undefined } },
    { name: 'an empty string', env: { VITE_API_BASE_URL: '' } },
    { name: 'blanks', env: { VITE_API_BASE_URL: '   ' } },
    { name: 'a leading blank', env: { VITE_API_BASE_URL: ' /api/v1' } },
    {
      name: 'a path without leading slash',
      env: { VITE_API_BASE_URL: 'api/v1' },
    },
    { name: 'the bare root', env: { VITE_API_BASE_URL: '/' } },
    {
      name: 'a protocol-relative URL',
      env: { VITE_API_BASE_URL: '//evil.example/api' },
    },
    { name: 'three slashes', env: { VITE_API_BASE_URL: '///api' } },
    {
      name: 'a backslash after the first slash',
      env: { VITE_API_BASE_URL: '/\\evil.example/api' },
    },
    {
      name: 'a backslash later in the path',
      env: { VITE_API_BASE_URL: '/api\\v1' },
    },
    { name: 'a tab', env: { VITE_API_BASE_URL: '/\t/evil.example/api' } },
    { name: 'a line feed', env: { VITE_API_BASE_URL: '/\n/evil.example/api' } },
    {
      name: 'a carriage return',
      env: { VITE_API_BASE_URL: '/\r/evil.example/api' },
    },
    { name: 'a space in the path', env: { VITE_API_BASE_URL: '/api v1' } },
    { name: 'a fragment', env: { VITE_API_BASE_URL: '/api#x' } },
    { name: 'text', env: { VITE_API_BASE_URL: 'not a url' } },
    { name: 'a number', env: { VITE_API_BASE_URL: 42 } },
    { name: 'null', env: { VITE_API_BASE_URL: null } },
    {
      name: 'an absolute URL in production',
      env: {
        MODE: 'production',
        VITE_API_BASE_URL: 'https://evil.example/api/v1',
      },
    },
    {
      name: 'an absolute URL in development',
      env: { MODE: 'development', VITE_API_BASE_URL: 'http://api.test/api/v1' },
    },
    {
      name: 'a javascript URL in test mode',
      env: { MODE: 'test', VITE_API_BASE_URL: 'javascript:alert(1)' },
    },
    {
      name: 'an absolute URL with a query in test mode',
      env: { MODE: 'test', VITE_API_BASE_URL: 'http://api.test/api?x=1' },
    },
  ])('rejects $name and names the setting', ({ env }) => {
    const error = errorOf(() => parseApiBaseUrl(env))

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('VITE_API_BASE_URL')
  })

  // tests.md: web-api-client C39
  it('reads /api/v1 from the committed env in production mode', () => {
    // Vitest copies .env.test into process.env, and loadEnv lets process.env win.
    vi.stubEnv('VITE_API_BASE_URL', undefined)
    const env = {
      ...loadEnv('production', process.cwd(), ''),
      MODE: 'production',
    }

    expect(parseApiBaseUrl(env)).toBe('/api/v1')
  })
})
