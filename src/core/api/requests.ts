import type { z } from 'zod'
import { apiBaseUrl } from './config'
import { DataError, isDataError } from './DataError'
import { dataErrorFromResponse } from './dataErrorFromResponse'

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
export function apiUrl(path: string, query: QueryParams = {}): string {
  const joined = `${apiBaseUrl}${path}`
  const url = apiBaseUrl.startsWith('/')
    ? new URL(joined, globalThis.location.origin)
    : new URL(joined)
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined)
      url.searchParams.append(key, String(value))
  }
  return url.href
}

function requestInit(
  method: string,
  body: unknown,
  signal: AbortSignal,
): RequestInit {
  if (body === undefined) return { method, signal }
  if (body instanceof FormData) return { method, body, signal }
  return {
    method,
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
    signal,
  }
}

function failure(
  error: unknown,
  signal: AbortSignal | undefined,
  timedOut: boolean,
): unknown {
  if (signal?.aborted) return signal.reason
  if (timedOut) return new DataError('timeout', { cause: error })
  if (isDataError(error)) return error
  return new DataError('network', { cause: error })
}

async function send<T>(
  fetchFn: FetchFn,
  method: string,
  path: string,
  options: RequestOptions,
  read: (response: Response) => Promise<T>,
): Promise<T> {
  const { query, body, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = options
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort(new DOMException('The request timed out', 'TimeoutError'))
  }, timeoutMs)
  const forwardAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', forwardAbort, { once: true })
  try {
    signal?.throwIfAborted()
    const response = await fetchFn(
      apiUrl(path, query),
      requestInit(method, body, controller.signal),
    )
    if (!response.ok) throw await dataErrorFromResponse(response)
    return await read(response)
  } catch (error) {
    throw failure(error, signal, timedOut)
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', forwardAbort)
  }
}

async function readJson<T>(
  response: Response,
  schema: z.ZodType<T>,
): Promise<T> {
  const text = await response.text()
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    throw new DataError('serialization', { cause: error })
  }
  const parsed = schema.safeParse(json)
  if (!parsed.success)
    throw new DataError('serialization', { cause: parsed.error })
  return parsed.data
}

/** Builds the request functions on top of `fetchFn`, which sends every request. */
export function createRequests(fetchFn: FetchFn): Requests {
  return {
    requestJson: (method, path, schema, options = {}) =>
      send(fetchFn, method, path, options, (response) =>
        readJson(response, schema),
      ),
    requestVoid: (method, path, options = {}) =>
      send(fetchFn, method, path, options, async (response) => {
        await response.body?.cancel()
      }),
  }
}
