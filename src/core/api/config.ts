import { z } from 'zod'

// Rejects backslashes and control characters, since browsers resolve `/\host` and `/\t/host` like `//host`.
const basePathSchema = z
  .string()
  .regex(/^(\/[A-Za-z0-9._~!$&'()*+,;=:@%-]+)+\/?$/)

const absoluteUrlSchema = z
  .url({ protocol: /^https?$/ })
  .refine((value) => !value.includes('?') && !value.includes('#'))

/**
 * Reads and checks `VITE_API_BASE_URL`. Returns it without a trailing `/`.
 * Throws an Error naming VITE_API_BASE_URL when it is missing or invalid.
 */
export function parseApiBaseUrl(env: Record<string, unknown>): string {
  const value = env.VITE_API_BASE_URL
  const schema =
    env.MODE === 'test' ? basePathSchema.or(absoluteUrlSchema) : basePathSchema
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    throw new Error(
      `VITE_API_BASE_URL must be an API base path like /api/v1, got ${JSON.stringify(value)}`,
    )
  }
  return parsed.data.replace(/\/$/, '')
}

export const apiBaseUrl: string = parseApiBaseUrl(import.meta.env)
