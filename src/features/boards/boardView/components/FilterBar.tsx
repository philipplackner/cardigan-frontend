import type { ReactNode } from 'react'
import type { BoardFilterAction } from '../hooks/useBoardFilter'
import type { BoardViewState } from '../hooks/useBoardViewModel'

type FilterBarProps = {
  filter: BoardViewState['filter']
  onAction: (action: BoardFilterAction) => void
}

/** The result bar, with the selected labels above it on phone. */
export function FilterBar(_props: FilterBarProps): ReactNode {
  throw new Error('not implemented')
}
