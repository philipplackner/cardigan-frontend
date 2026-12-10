/**
 * Reads and checks `VITE_API_BASE_URL`. Returns it without a trailing `/`.
 * Throws an Error naming VITE_API_BASE_URL when it is missing or invalid.
 */
export function parseApiBaseUrl(_env: Record<string, unknown>): string {
  throw new Error('not implemented')
}

export const apiBaseUrl: string = parseApiBaseUrl(import.meta.env)
