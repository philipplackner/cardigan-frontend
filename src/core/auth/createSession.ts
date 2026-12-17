import { DataError, isDataError } from '@/core/api/DataError'
import { currentUserDtoSchema } from '@/core/api/generated/zod.gen'
import { createRequests, type FetchFn } from '@/core/api/requests'
import * as authApi from './authApi'
import type { Credentials, SessionUser, StartedSession } from './authApi'
import type { AuthMessage, AuthTabs } from './authTabs'

/** How long a tab that waited for the lock waits for the result of the tab that held it. */
export const SHARED_RESULT_WAIT_MS = 1000

/** How long a log out that waited for the lock waits for a newer log in before it tells the backend. */
export const LOG_OUT_WAIT_MS = 250

export type SessionState =
  | { status: 'unknown' }
  /**
   * `hasToken` is false only after a temporary failure on page load.
   * `sessionId` changes with every new user session.
   */
  | {
      status: 'signedIn'
      sessionId: number
      hasToken: boolean
      email: string | null
    }
  | { status: 'signedOut'; reason: 'none' | 'expired' }

/** The app-wide session. Signed-in screens use `useSession()` instead. */
export type Session = {
  /** Returns the same object until something changes. */
  getState(): SessionState
  /** Calls the listener after every state change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Restores the session once per page load. Never rejects and never resolves with 'unknown'. */
  ensureSession(): Promise<SessionState>
  /** Rejects with `DataError`. */
  logIn(credentials: Credentials): Promise<void>
  /** Rejects with `DataError`. */
  register(credentials: Credentials): Promise<void>
  /** Ends the session at once, then tells the backend. Never throws. */
  logOut(): void
  /** Turns reason 'expired' into 'none'. */
  forgetExpiry(): void
  /** Sends a request with the access token. Refreshes and retries once after a 401. */
  fetchWithAuth: FetchFn
  /** Stops listening to other tabs. */
  dispose(): void
}

type SignedIn = Extract<SessionState, { status: 'signedIn' }>

function isRejectedRefresh(error: unknown): boolean {
  return (
    isDataError(error) &&
    error.status === 401 &&
    error.code === 'INVALID_REFRESH_TOKEN'
  )
}

function orAborted(
  promise: Promise<void>,
  signal: AbortSignal | null | undefined,
): Promise<void> {
  if (!signal) return promise
  let onAbort = () => {}
  const aborted = new Promise<never>((_resolve, reject) => {
    onAbort = () => reject(signal.reason)
    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort, { once: true })
  })
  return Promise.race([promise, aborted]).finally(() =>
    signal.removeEventListener('abort', onAbort),
  )
}

/** Creates the session of one tab. It starts as 'unknown' until `ensureSession` is called. */
export function createSession({ tabs }: { tabs: AuthTabs }): Session {
  let state: SessionState = { status: 'unknown' }
  // Never part of the state, so it can't reach React, storage or a log.
  let token: string | null = null
  // Counts stored tokens. The backend can issue the same text twice, so it can't tell tokens apart.
  let tokenVersion = 0
  let user: SessionUser | null = null
  let lastSessionId = 0
  let restoring: Promise<void> | null = null
  let runningRefresh: Promise<void> | null = null
  let emailLoadingFor: number | null = null
  let messageDuringRefresh: AuthMessage | null = null
  // The log out whose request isn't sent yet. A newer log in makes it outdated.
  let waitingLogOut: { isOutdated: boolean } | null = null
  const messageWaiters = new Set<(message: AuthMessage) => void>()
  const listeners = new Set<() => void>()

  function setState(next: SessionState) {
    state = next
    for (const listener of [...listeners]) listener()
  }

  function storeToken(nextToken: string) {
    token = nextToken
    tokenVersion += 1
  }

  function setSignedIn(sessionId: number, nextUser: SessionUser | null) {
    user = nextUser
    const next: SignedIn = {
      status: 'signedIn',
      sessionId,
      hasToken: token !== null,
      email: user?.email ?? null,
    }
    const isUnchanged =
      state.status === 'signedIn' &&
      state.sessionId === next.sessionId &&
      state.hasToken === next.hasToken &&
      state.email === next.email
    if (!isUnchanged) setState(next)
  }

  function startSession(nextUser: SessionUser | null) {
    lastSessionId += 1
    setSignedIn(lastSessionId, nextUser)
  }

  function endSession(reason: 'none' | 'expired') {
    token = null
    user = null
    setState({ status: 'signedOut', reason })
  }

  function expireEverywhere() {
    endSession(state.status === 'unknown' ? 'none' : 'expired')
    tabs.post({ type: 'ended', reason: 'expired' })
  }

  function isCurrent(sessionId: number) {
    return state.status === 'signedIn' && state.sessionId === sessionId
  }

  function takeRefreshedToken(
    accessToken: string,
    refreshedUser: SessionUser | null,
  ) {
    const isOtherUser =
      user !== null && refreshedUser !== null && user.id !== refreshedUser.id
    storeToken(accessToken)
    if (state.status !== 'signedIn' || isOtherUser) startSession(refreshedUser)
    else setSignedIn(state.sessionId, user ?? refreshedUser)
    void loadMissingEmail()
  }

  async function loadMissingEmail() {
    if (state.status !== 'signedIn' || user !== null) return
    const { sessionId } = state
    if (emailLoadingFor === sessionId) return
    emailLoadingFor = sessionId
    try {
      const { id, email } = await requestJson(
        'GET',
        '/users/me',
        currentUserDtoSchema,
      )
      if (isCurrent(sessionId) && user === null)
        setSignedIn(sessionId, { id, email })
    } catch {
      // The email stays empty and is loaded again with the next token.
    } finally {
      if (emailLoadingFor === sessionId) emailLoadingFor = null
    }
  }

  function applyLogIn({ accessToken, user: nextUser }: StartedSession) {
    if (waitingLogOut) waitingLogOut.isOutdated = true
    waitingLogOut = null
    storeToken(accessToken)
    if (state.status === 'signedIn' && user?.id === nextUser.id)
      setSignedIn(state.sessionId, nextUser)
    else startSession(nextUser)
  }

  function applyMessage(message: AuthMessage) {
    switch (message.type) {
      case 'signedIn': {
        const crossedWithLogOut = waitingLogOut !== null
        applyLogIn(message)
        // This tab's `ended` may have signed out the tab that logged in.
        if (crossedWithLogOut) tabs.post(message)
        break
      }
      case 'refreshed':
        if (state.status !== 'signedOut')
          takeRefreshedToken(message.accessToken, message.user)
        break
      case 'ended':
        if (state.status === 'signedOut') break
        endSession(
          state.status === 'signedIn' && message.reason === 'expired'
            ? 'expired'
            : 'none',
        )
        break
      case 'refreshFailed':
        break
    }
  }

  const unsubscribeFromTabs = tabs.subscribe((message) => {
    applyMessage(message)
    messageDuringRefresh = message
    for (const onMessage of [...messageWaiters]) onMessage(message)
  })

  // A tab's message can arrive after its lock is free.
  function waitForMessage(
    ms: number,
    type?: AuthMessage['type'],
  ): Promise<void> {
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer)
        messageWaiters.delete(onMessage)
        resolve()
      }
      const onMessage = (message: AuthMessage) => {
        if (type === undefined || message.type === type) finish()
      }
      const timer = setTimeout(finish, ms)
      messageWaiters.add(onMessage)
    })
  }

  async function resultOfOtherTab(): Promise<AuthMessage | null> {
    if (!messageDuringRefresh) await waitForMessage(SHARED_RESULT_WAIT_MS)
    return messageDuringRefresh
  }

  async function requestRefresh(hasEnded: () => boolean) {
    let accessToken: string
    try {
      accessToken = await authApi.refresh()
    } catch (error) {
      if (!hasEnded()) reportFailedRefresh(error)
      return
    }
    if (hasEnded()) return
    takeRefreshedToken(accessToken, user)
    tabs.post({ type: 'refreshed', accessToken, user })
  }

  function reportFailedRefresh(error: unknown) {
    if (isRejectedRefresh(error)) {
      expireEverywhere()
      return
    }
    const { kind, status } = isDataError(error)
      ? error
      : new DataError('unknown')
    tabs.post({ type: 'refreshFailed', kind, status })
    throw error
  }

  async function refreshInLock(
    failedVersion: number,
    hasEnded: () => boolean,
    waited: boolean,
  ) {
    if (hasEnded()) return
    if (waited) {
      const result = await resultOfOtherTab()
      if (hasEnded()) return
      if (result?.type === 'refreshFailed')
        throw new DataError(result.kind, { status: result.status })
    }
    if (tokenVersion !== failedVersion) return
    await requestRefresh(hasEnded)
  }

  function refreshShared(failedVersion: number): Promise<void> {
    if (runningRefresh) return runningRefresh
    const startedIn = state
    const hasEnded = () =>
      startedIn.status === 'signedIn'
        ? !isCurrent(startedIn.sessionId)
        : state.status === 'signedOut'
    messageDuringRefresh = null
    runningRefresh = tabs
      .runExclusive((waited) => refreshInLock(failedVersion, hasEnded, waited))
      .finally(() => {
        runningRefresh = null
      })
    return runningRefresh
  }

  async function replaceToken(
    failedVersion: number,
    sessionId: number,
    signal: AbortSignal | null | undefined,
  ) {
    await orAborted(refreshShared(failedVersion), signal)
    // The refresh it joined may have been for an older token.
    if (isCurrent(sessionId) && tokenVersion === failedVersion)
      await orAborted(refreshShared(failedVersion), signal)
  }

  function sendWithToken(url: string, init: RequestInit) {
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${token}`)
    return fetch(url, { ...init, headers })
  }

  const fetchWithAuth: FetchFn = async (url, init) => {
    if (state.status !== 'signedIn') return fetch(url, init)
    const { sessionId } = state
    const hadToken = token !== null
    if (!hadToken) {
      await replaceToken(tokenVersion, sessionId, init.signal)
      if (!isCurrent(sessionId))
        throw new DataError('unauthorized', { status: 401 })
    }

    let sentVersion = tokenVersion
    let response = await sendWithToken(url, init)
    if (response.status !== 401 || !isCurrent(sessionId)) return response

    if (hadToken) {
      await replaceToken(sentVersion, sessionId, init.signal)
      if (!isCurrent(sessionId)) return response
      sentVersion = tokenVersion
      response = await sendWithToken(url, init)
      if (response.status !== 401 || !isCurrent(sessionId)) return response
    }
    // Another tab may have replaced the token meanwhile, and the newest one may be fine.
    if (tokenVersion === sentVersion) expireEverywhere()
    return response
  }

  const { requestJson } = createRequests(fetchWithAuth)

  async function restore() {
    try {
      await refreshShared(tokenVersion)
    } catch {
      // A temporary failure. The next request tries again.
    }
    if (state.status === 'unknown') startSession(null)
  }

  function startWith(request: () => Promise<StartedSession>): Promise<void> {
    return tabs.runExclusive(async () => {
      const started = await request()
      applyLogIn(started)
      tabs.post({ type: 'signedIn', ...started })
    })
  }

  async function sendLogOut(logOut: { isOutdated: boolean }, waited: boolean) {
    if (waited && !logOut.isOutdated)
      await waitForMessage(LOG_OUT_WAIT_MS, 'signedIn')
    // After a newer log in, the cookie belongs to that session.
    if (logOut.isOutdated) return
    waitingLogOut = null
    await authApi.logOut()
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    async ensureSession() {
      if (state.status === 'unknown') await (restoring ??= restore())
      return state
    },
    logIn: (credentials) => startWith(() => authApi.logIn(credentials)),
    register: (credentials) => startWith(() => authApi.register(credentials)),
    logOut() {
      if (state.status === 'signedOut') return
      endSession('none')
      tabs.post({ type: 'ended', reason: 'loggedOut' })
      const logOut = { isOutdated: false }
      waitingLogOut = logOut
      tabs.runExclusive((waited) => sendLogOut(logOut, waited)).catch(() => {})
    },
    forgetExpiry() {
      if (state.status === 'signedOut' && state.reason === 'expired')
        setState({ status: 'signedOut', reason: 'none' })
    },
    fetchWithAuth,
    dispose: unsubscribeFromTabs,
  }
}
