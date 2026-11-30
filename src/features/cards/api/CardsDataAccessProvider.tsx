import type { ReactNode } from 'react'
import type { CardsDataAccess } from '../types'

type CardsDataAccessProviderProps = {
  dataAccess: CardsDataAccess
  children: ReactNode
}

/** Gives the card detail its data access. The app layer provides the real one. */
export function CardsDataAccessProvider(
  _props: CardsDataAccessProviderProps,
): ReactNode {
  throw new Error('not implemented')
}
