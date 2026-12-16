const BOARD_LIST_PATH = '/'
const AUTH_PATHS = ['/login', '/register']
const BASE_ORIGIN = 'http://app.invalid'

/** The path, query string and hash if `value` is a valid target inside the app, otherwise '/'. */
export function safeRedirectPath(value: unknown): string {
  if (typeof value !== 'string') return BOARD_LIST_PATH
  if (!value.startsWith('/') || value.startsWith('//')) return BOARD_LIST_PATH
  // The browser drops tabs and dots and turns `\` into `/`, so only the resolved URL is safe to check.
  const url = URL.parse(value, BASE_ORIGIN)
  if (url?.origin !== BASE_ORIGIN) return BOARD_LIST_PATH
  const { pathname, search, hash } = url
  if (pathname.startsWith('//')) return BOARD_LIST_PATH
  if (AUTH_PATHS.includes(pathname.replace(/\/+$/, ''))) return BOARD_LIST_PATH
  return `${pathname}${search}${hash}`
}

/** The `redirect` search value for a location, or undefined for '/' and for targets `safeRedirectPath` refuses. */
export function redirectParam(href: string): string | undefined {
  const target = safeRedirectPath(href)
  return target === BOARD_LIST_PATH ? undefined : target
}
