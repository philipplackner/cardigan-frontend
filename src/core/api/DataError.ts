export type DataErrorKind =
  | 'network'
  | 'timeout'
  | 'badRequest'
  | 'unauthorized'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'payloadTooLarge'
  | 'tooManyRequests'
  | 'server'
  | 'serialization'
  | 'unknown'

export type ApiFieldError = {
  field: string
  code: string
  min?: number
  max?: number
}

export type DataErrorOptions = {
  status?: number
  code?: string
  fieldErrors?: ApiFieldError[]
  retryAfterSeconds?: number | null
  cause?: unknown
}

/**
 * The one error type of the API client. `name` is `'DataError'`, `message` is the kind,
 * or `${kind} (${code})` when a code is present.
 */
export class DataError extends Error {
  readonly kind: DataErrorKind
  /** `undefined` for network, timeout and serialization failures. */
  readonly status: number | undefined
  /** `undefined` when the body isn't problem details. */
  readonly code: string | undefined
  /** Empty when the response had no field errors. */
  readonly fieldErrors: readonly ApiFieldError[]
  /** `null` unless a valid `Retry-After` header was sent. */
  readonly retryAfterSeconds: number | null

  constructor(kind: DataErrorKind, options: DataErrorOptions = {}) {
    super(
      options.code === undefined ? kind : `${kind} (${options.code})`,
      options.cause === undefined ? undefined : { cause: options.cause },
    )
    this.name = 'DataError'
    this.kind = kind
    this.status = options.status
    this.code = options.code
    this.fieldErrors = options.fieldErrors ?? []
    this.retryAfterSeconds = options.retryAfterSeconds ?? null
  }
}

export function isDataError(error: unknown): error is DataError {
  return error instanceof DataError
}
