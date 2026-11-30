import {
  queryOptions,
  useMutation,
  useQueryClient,
  type DefaultOptions,
} from '@tanstack/react-query'
import {
  CardsError,
  type CardDetail,
  type CardsDataAccess,
  type CardsErrorKind,
  type CardUpdate,
} from '../types'
import { useCardsDataAccess } from './CardsDataAccessContext'

export const cardKeys = {
  all: ['cards'] as const,
  detail: (boardId: string, cardId: string) =>
    ['cards', boardId, cardId] as const,
}

/** The failure kind of a rejected card call. Anything that isn't a `CardsError` counts as `other`. */
export function cardsErrorOf(error: unknown): CardsErrorKind {
  return error instanceof CardsError ? error.error : { kind: 'other' }
}

/** A query `retry` setting: a boolean, a maximum count or a function. */
type Retry = NonNullable<DefaultOptions['queries']>['retry']

function shouldRetry(
  retry: Retry,
  failureCount: number,
  error: Error,
): boolean {
  if (typeof retry === 'function') return retry(failureCount, error)
  if (typeof retry === 'number') return failureCount < retry
  return retry ?? false
}

/**
 * The card for the card detail, key `['cards', boardId, cardId]`. Every mount loads it again, and a
 * `notFound` is never retried. Other failures follow `retry`, which defaults to the app's `false`;
 * pass the client's default to keep it.
 */
export function cardQueryOptions(
  dataAccess: CardsDataAccess,
  boardId: string,
  cardId: string,
  retry?: Retry,
) {
  return queryOptions({
    queryKey: cardKeys.detail(boardId, cardId),
    queryFn: (): Promise<CardDetail> => dataAccess.loadCard(boardId, cardId),
    staleTime: 0,
    refetchOnMount: 'always',
    retry: (failureCount, error) =>
      cardsErrorOf(error).kind !== 'notFound' &&
      shouldRetry(retry, failureCount, error),
  })
}

/** Saves the draft. On success the cached card is replaced with the stored one. */
export function useUpdateCard(boardId: string, cardId: string) {
  const dataAccess = useCardsDataAccess()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (update: CardUpdate) =>
      dataAccess.updateCard(boardId, cardId, update),
    onSuccess: (card) => {
      queryClient.setQueryData(cardKeys.detail(boardId, cardId), card)
    },
  })
}

/** Deletes the card. A 404 counts as deleted (D10). The cached card is removed. */
export function useDeleteCard(boardId: string, cardId: string) {
  const dataAccess = useCardsDataAccess()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      try {
        await dataAccess.deleteCard(boardId, cardId)
      } catch (error) {
        if (cardsErrorOf(error).kind !== 'notFound') throw error
      }
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: cardKeys.detail(boardId, cardId) })
    },
  })
}
