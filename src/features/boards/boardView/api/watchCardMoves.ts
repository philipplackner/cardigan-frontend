import {
  matchMutation,
  type Mutation,
  type QueryClient,
} from '@tanstack/react-query'
import { cardMoveKeys, cardMoveReloads } from '../../api/cardMoves'

const watchedClients = new WeakSet<QueryClient>()

const askBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault()

/**
 * Watches the client's card moves until none is unsaved. Meanwhile the browser asks before the tab
 * closes, and a board whose running move is removed, for example by `queryClient.clear()`, loses its
 * reload record. Call it before a move starts.
 */
export function watchCardMoves(queryClient: QueryClient): void {
  if (watchedClients.has(queryClient)) return
  watchedClients.add(queryClient)
  const mutationCache = queryClient.getMutationCache()
  // Own list, because `clear()` empties the cache before it reports each removed mutation.
  const unsaved = new Set<Mutation>()

  const add = (mutation: Mutation) => {
    if (unsaved.size === 0) {
      window.addEventListener('beforeunload', askBeforeLeaving)
    }
    unsaved.add(mutation)
  }
  const remove = (mutation: Mutation) => {
    if (!unsaved.delete(mutation) || unsaved.size > 0) return
    window.removeEventListener('beforeunload', askBeforeLeaving)
    unsubscribe()
    watchedClients.delete(queryClient)
  }
  const forgetReloadOf = (mutation: Mutation) => {
    const { status, isPaused } = mutation.state
    const boardId = mutation.options.mutationKey?.[2]
    const isRunning = status === 'pending' && !isPaused
    if (isRunning && typeof boardId === 'string') {
      cardMoveReloads(queryClient).delete(boardId)
    }
  }
  const unsubscribe = mutationCache.subscribe(({ type, mutation }) => {
    if (
      !mutation ||
      !matchMutation({ mutationKey: cardMoveKeys.all }, mutation)
    ) {
      return
    }
    if (type === 'removed') {
      forgetReloadOf(mutation)
      remove(mutation)
    } else if (mutation.state.status !== 'pending') {
      remove(mutation)
    } else if (mutationCache.getAll().includes(mutation)) {
      add(mutation)
    }
  })
}
