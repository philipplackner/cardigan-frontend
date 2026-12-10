import type { z } from 'zod'

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>

export type RequestOptions = {
  query?: QueryParams
  /** Sent as JSON; `FormData` is sent as is. */
  body?: unknown
  /** The caller's cancel signal, for example TanStack Query's. */
  signal?: AbortSignal
  /** Defaults to `DEFAULT_TIMEOUT_MS`. */
  timeoutMs?: number
}

export const DEFAULT_TIMEOUT_MS = 30_000

/** Joins the API base URL, `path` and the query. `null` and `undefined` values are skipped. */
export function apiUrl(_path: string, _query?: QueryParams): string {
  throw new Error('not implemented')
}

/**
 * Sends a request and parses the JSON response with `schema`. Rejects with `DataError`,
 * or with the abort reason of `options.signal` when the caller cancels.
 */
export function requestJson<T>(
  _method: string,
  _path: string,
  _schema: z.ZodType<T>,
  _options?: RequestOptions,
): Promise<T> {
  throw new Error('not implemented')
}

/**
 * Sends a request and ignores the response body. Rejects with `DataError`,
 * or with the abort reason of `options.signal` when the caller cancels.
 */
export function requestVoid(
  _method: string,
  _path: string,
  _options?: RequestOptions,
): Promise<void> {
  throw new Error('not implemented')
}
