import type { QueryClient } from '@tanstack/react-query'
import type { AnyRouter } from '@tanstack/react-router'
import type { Session } from '@/core/auth/createSession'

/** Reacts to session changes: clears the query cache and navigates. Returns the function that stops it. */
export function connectSession(_options: {
  session: Session
  router: AnyRouter
  queryClient: QueryClient
}): () => void {
  throw new Error('not implemented')
}
