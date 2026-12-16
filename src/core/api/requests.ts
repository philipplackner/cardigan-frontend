import type { z } from 'zod'

/** Sends one request. `fetch` itself, or a function that adds to it. */
export type FetchFn = (url: string, init: RequestInit) => Promise<Response>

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

export type Requests = {
  /**
   * Sends a request and parses the JSON response with `schema`. Rejects with `DataError`,
   * or with the abort reason of `options.signal` when the caller cancels.
   */
  requestJson<T>(
    method: string,
    path: string,
    schema: z.ZodType<T>,
    options?: RequestOptions,
  ): Promise<T>
  /**
   * Sends a request and ignores the response body. Rejects with `DataError`,
   * or with the abort reason of `options.signal` when the caller cancels.
   */
  requestVoid(
    method: string,
    path: string,
    options?: RequestOptions,
  ): Promise<void>
}

export const DEFAULT_TIMEOUT_MS = 30_000

/** Joins the API base URL, `path` and the query. `null` and `undefined` values are skipped. */
export function apiUrl(_path: string, _query: QueryParams = {}): string {
  throw new Error('not implemented')
}

/** Builds the request functions on top of `fetchFn`, which sends every request. */
export function createRequests(_fetchFn: FetchFn): Requests {
  throw new Error('not implemented')
}
