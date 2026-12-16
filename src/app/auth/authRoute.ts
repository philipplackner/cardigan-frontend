import { redirect } from '@tanstack/react-router'
import { z } from 'zod'
import type { Session } from '@/core/auth/createSession'
import { safeRedirectPath } from './redirectTarget'

/** Search params of `/login` and `/register`. `redirect` is only safe to follow through `safeRedirectPath`. */
export const authSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
})

/** Guard of `/login` and `/register`. The form still shows when the session couldn't be checked. */
export async function leaveWhenSignedIn(
  session: Session,
  target: string | undefined,
): Promise<void> {
  const state = await session.ensureSession()
  if (state.status === 'signedIn' && state.hasToken)
    throw redirect({ href: safeRedirectPath(target) })
}
