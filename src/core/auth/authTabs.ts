import { z } from 'zod'
import type { DataErrorKind } from '@/core/api/DataError'
import type { SessionUser } from './authApi'

export type AuthMessage =
  | { type: 'signedIn'; accessToken: string; user: SessionUser }
  | { type: 'refreshed'; accessToken: string; user: SessionUser | null }
  | { type: 'refreshFailed'; kind: DataErrorKind; status?: number }
  | { type: 'ended'; reason: 'loggedOut' | 'expired' }

/** Coordinates the session between this tab and the other tabs of the app. */
export type AuthTabs = {
  /**
   * Runs tasks one at a time across all tabs, in the order they were asked for.
   * `waited` is true when another task held the lock.
   */
  runExclusive<T>(task: (waited: boolean) => Promise<T>): Promise<T>
  /** Reaches all other tabs, not the sender. */
  post(message: AuthMessage): void
  /** Returns the unsubscribe function. */
  subscribe(listener: (message: AuthMessage) => void): () => void
}

const LOCK_NAME = 'cardigan-auth'
const CHANNEL_NAME = 'cardigan-auth'

const dataErrorKindSchema = z.enum({
  network: 'network',
  timeout: 'timeout',
  badRequest: 'badRequest',
  unauthorized: 'unauthorized',
  forbidden: 'forbidden',
  notFound: 'notFound',
  conflict: 'conflict',
  payloadTooLarge: 'payloadTooLarge',
  tooManyRequests: 'tooManyRequests',
  server: 'server',
  serialization: 'serialization',
  unknown: 'unknown',
} satisfies { [Kind in DataErrorKind]: Kind })

const sessionUserSchema = z.object({ id: z.string(), email: z.string() })

const authMessageSchema: z.ZodType<AuthMessage> = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('signedIn'),
    accessToken: z.string(),
    user: sessionUserSchema,
  }),
  z.object({
    type: z.literal('refreshed'),
    accessToken: z.string(),
    user: sessionUserSchema.nullable(),
  }),
  z.object({
    type: z.literal('refreshFailed'),
    kind: dataErrorKindSchema,
    status: z.number().optional(),
  }),
  z.object({
    type: z.literal('ended'),
    reason: z.enum(['loggedOut', 'expired']),
  }),
])

type RunExclusive = AuthTabs['runExclusive']

function runWithWebLock(locks: LockManager): RunExclusive {
  return (task) =>
    locks.request(LOCK_NAME, { ifAvailable: true }, (lock) =>
      lock ? task(false) : locks.request(LOCK_NAME, () => task(true)),
    )
}

// Browsers hide Web Locks on insecure origins, such as a LAN address over HTTP.
function createTabQueue(): RunExclusive {
  let tail: Promise<unknown> = Promise.resolve()
  let pending = 0
  return (task) => {
    const waited = pending > 0
    pending += 1
    const result = tail
      .then(() => task(waited))
      .finally(() => {
        pending -= 1
      })
    tail = result.catch(() => {})
    return result
  }
}

/** `AuthTabs` for real browser tabs, with the Web Locks API and a `BroadcastChannel`. */
export function createBrowserAuthTabs(): AuthTabs {
  const locks = navigator.locks as LockManager | undefined
  const listeners = new Set<(message: AuthMessage) => void>()
  let channel: BroadcastChannel | null = null

  function openChannel() {
    const opened = new BroadcastChannel(CHANNEL_NAME)
    opened.onmessage = (event: MessageEvent<unknown>) => {
      // An old tab can receive messages of a newer deployment.
      const parsed = authMessageSchema.safeParse(event.data)
      if (parsed.success) listeners.forEach((listener) => listener(parsed.data))
    }
    return opened
  }

  return {
    runExclusive: locks ? runWithWebLock(locks) : createTabQueue(),
    post(message) {
      const target = channel ?? new BroadcastChannel(CHANNEL_NAME)
      target.postMessage(message)
      if (target !== channel) target.close()
    },
    subscribe(listener) {
      listeners.add(listener)
      channel ??= openChannel()
      return () => {
        listeners.delete(listener)
        if (listeners.size > 0) return
        channel?.close()
        channel = null
      }
    },
  }
}
