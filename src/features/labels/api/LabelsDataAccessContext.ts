import { createContext } from 'react'
import type { LabelsDataAccess } from '../types'

export const LabelsDataAccessContext = createContext<LabelsDataAccess | null>(
  null,
)

/** The labels data access. Throws outside `LabelsDataAccessProvider`. */
export function useLabelsDataAccess(): LabelsDataAccess {
  throw new Error('not implemented')
}
