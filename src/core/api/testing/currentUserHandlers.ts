import { delay, http, HttpResponse, type JsonBodyType } from 'msw'
import type { CurrentUserDto, Problem } from '@/core/api/generated/types.gen'

/** The API base URL from `.env.test`. */
export const testApiBaseUrl = 'http://api.test/api/v1'

export const currentUserUrl = `${testApiBaseUrl}/users/me`

export function aCurrentUserDto(
  overrides: Partial<CurrentUserDto> = {},
): CurrentUserDto {
  return {
    id: '3f2b8c1e-9a4d-4e2f-8b1a-0c9d7e6f5a43',
    email: 'ada@example.com',
    createdAt: '2026-12-10T08:15:30Z',
    ...overrides,
  }
}

/** A complete problem-details body: all six fields with their documented types. */
export function aProblem(
  status: number,
  overrides: Partial<Problem> = {},
): Problem {
  return {
    type: 'about:blank',
    title: 'Request failed',
    status,
    detail: 'The request could not be completed.',
    code: 'INTERNAL_ERROR',
    fieldErrors: [],
    ...overrides,
  }
}

/** A complete problem body with one of its fields removed. */
export function aProblemWithout(
  status: number,
  field: keyof Problem,
): Partial<Problem> {
  const problem: Partial<Problem> = aProblem(status, { code: 'CONFLICT' })
  delete problem[field]
  return problem
}

/**
 * An error response with `application/problem+json`. `body` is JSON-encoded unless
 * it is a string, which is sent as is.
 */
export function problemResponse(
  status: number,
  body: unknown = aProblem(status),
  headers: Record<string, string> = {},
): Response {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/problem+json', ...headers },
  })
}

export const currentUserHandlers = {
  ok: (body: JsonBodyType = aCurrentUserDto()) =>
    http.get(currentUserUrl, () => HttpResponse.json(body)),
  problem: (
    status: number,
    body: unknown = aProblem(status),
    headers: Record<string, string> = {},
  ) => http.get(currentUserUrl, () => problemResponse(status, body, headers)),
  networkError: () => http.get(currentUserUrl, () => HttpResponse.error()),
  neverAnswers: () =>
    http.get(currentUserUrl, async () => {
      await delay('infinite')
      return HttpResponse.json(aCurrentUserDto())
    }),
}
