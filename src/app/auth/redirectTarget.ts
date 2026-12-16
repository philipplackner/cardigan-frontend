/** The path, query string and hash if `value` is a valid target inside the app, otherwise '/'. */
export function safeRedirectPath(_value: unknown): string {
  throw new Error('not implemented')
}

/** The `redirect` search value for a location, or undefined for '/' and for targets `safeRedirectPath` refuses. */
export function redirectParam(_href: string): string | undefined {
  throw new Error('not implemented')
}
