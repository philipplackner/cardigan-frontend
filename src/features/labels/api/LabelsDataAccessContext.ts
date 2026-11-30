import { createContext, useContext } from 'react'
import type { LabelsDataAccess } from '../types'

export const LabelsDataAccessContext = createContext<LabelsDataAccess | null>(
  null,
)

/** The labels data access. Throws outside `LabelsDataAccessProvider`. */
export function useLabelsDataAccess(): LabelsDataAccess {
  const dataAccess = useContext(LabelsDataAccessContext)
  if (!dataAccess) {
    throw new Error(
      'useLabelsDataAccess must be used inside LabelsDataAccessProvider',
    )
  }
  return dataAccess
}
