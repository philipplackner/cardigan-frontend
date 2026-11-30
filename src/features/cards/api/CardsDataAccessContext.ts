import { createContext } from 'react'
import type { CardsDataAccess } from '../types'

export const CardsDataAccessContext = createContext<CardsDataAccess | null>(
  null,
)

/** The cards data access. Throws outside `CardsDataAccessProvider`. */
export function useCardsDataAccess(): CardsDataAccess {
  throw new Error('not implemented')
}
