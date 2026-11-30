import type { DataTag, UseQueryOptions } from '@tanstack/react-query'
import type { CardDetail, CardsDataAccess } from '../types'

export const cardKeys = {
  all: ['cards'] as const,
  detail: (boardId: string, cardId: string) =>
    ['cards', boardId, cardId] as const,
}

type CardKey = ReturnType<typeof cardKeys.detail>

export type CardQueryOptions = UseQueryOptions<
  CardDetail,
  Error,
  CardDetail,
  CardKey
> & { queryKey: DataTag<CardKey, CardDetail, Error> }

/**
 * The card for the card detail, key `['cards', boardId, cardId]`. Every mount loads it again, and a
 * `notFound` is never retried.
 */
export function cardQueryOptions(
  _dataAccess: CardsDataAccess,
  _boardId: string,
  _cardId: string,
): CardQueryOptions {
  throw new Error('not implemented')
}
