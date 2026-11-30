import { createContext, useContext } from 'react'
import type { CardsDataAccess } from '../types'

export const CardsDataAccessContext = createContext<CardsDataAccess | null>(
  null,
)

/** The cards data access. Throws outside `CardsDataAccessProvider`. */
export function useCardsDataAccess(): CardsDataAccess {
  const dataAccess = useContext(CardsDataAccessContext)
  if (!dataAccess) {
    throw new Error(
      'useCardsDataAccess must be used inside CardsDataAccessProvider',
    )
  }
  return dataAccess
}
