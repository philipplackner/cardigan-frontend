import type { ReactNode } from 'react'
import type { LabelsDataAccess } from '../types'
import { LabelsDataAccessContext } from './LabelsDataAccessContext'

type LabelsDataAccessProviderProps = {
  dataAccess: LabelsDataAccess
  children: ReactNode
}

/** Gives the label hooks their data access. The app layer provides the real one. */
export function LabelsDataAccessProvider({
  dataAccess,
  children,
}: LabelsDataAccessProviderProps) {
  return (
    <LabelsDataAccessContext value={dataAccess}>
      {children}
    </LabelsDataAccessContext>
  )
}
