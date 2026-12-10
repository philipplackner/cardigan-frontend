import { problemSchema } from '@/core/api/generated/zod.gen'
import { type ApiFieldError, DataError, type DataErrorKind } from './DataError'

export const MAX_RETRY_AFTER_SECONDS = 86_400

const kindsByStatus: Partial<Record<number, DataErrorKind>> = {
  400: 'badRequest',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'notFound',
  408: 'timeout',
  409: 'conflict',
  413: 'payloadTooLarge',
  422: 'badRequest',
  429: 'tooManyRequests',
}

type ProblemFields = { code?: string; fieldErrors: ApiFieldError[] }

async function readProblem(response: Response): Promise<ProblemFields> {
  try {
    const parsed = problemSchema.safeParse(JSON.parse(await response.text()))
    if (!parsed.success) return { fieldErrors: [] }
    return {
      code: parsed.data.code,
      fieldErrors: parsed.data.fieldErrors.map((fieldError) => ({
        ...fieldError,
        code: fieldError.code.trim().toUpperCase(),
      })),
    }
  } catch {
    return { fieldErrors: [] }
  }
}

/** Never throws. Reads the body at most once. */
export async function dataErrorFromResponse(
  response: Response,
): Promise<DataError> {
  const { code, fieldErrors } = await readProblem(response)
  return new DataError(kindForStatus(response.status), {
    status: response.status,
    code,
    fieldErrors,
    retryAfterSeconds: parseRetryAfter(response.headers.get('retry-after')),
  })
}

export function kindForStatus(status: number): DataErrorKind {
  if (status >= 500 && status <= 599) return 'server'
  return kindsByStatus[status] ?? 'unknown'
}

/**
 * Whole seconds from 1 to `MAX_RETRY_AFTER_SECONDS` from a `Retry-After` value, else `null`.
 * Accepts only `/^\d+$/`.
 */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) return null
  const seconds = Number(value)
  return seconds >= 1 && seconds <= MAX_RETRY_AFTER_SECONDS ? seconds : null
}
