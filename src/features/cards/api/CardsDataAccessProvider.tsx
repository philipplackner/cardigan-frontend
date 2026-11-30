import type { ReactNode } from 'react'
import type { CardsDataAccess } from '../types'
import { CardsDataAccessContext } from './CardsDataAccessContext'

type CardsDataAccessProviderProps = {
  dataAccess: CardsDataAccess
  children: ReactNode
}

/** Gives the card detail its data access. The app layer provides the real one. */
export function CardsDataAccessProvider({
  dataAccess,
  children,
}: CardsDataAccessProviderProps) {
  return (
    <CardsDataAccessContext value={dataAccess}>
      {children}
    </CardsDataAccessContext>
  )
}
