import type { ReactNode } from 'react'
import type { LabelsDataAccess } from '../types'

type LabelsDataAccessProviderProps = {
  dataAccess: LabelsDataAccess
  children: ReactNode
}

/** Gives the label hooks their data access. The app layer provides the real one. */
export function LabelsDataAccessProvider(
  _props: LabelsDataAccessProviderProps,
): ReactNode {
  throw new Error('not implemented')
}
