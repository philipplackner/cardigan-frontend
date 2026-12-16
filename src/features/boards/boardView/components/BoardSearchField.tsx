import type { ReactNode } from 'react'

type BoardSearchFieldProps = {
  text: string
  onChange: (text: string) => void
  onClear: () => void
  /** Shows the X also without text, as on phones. */
  isClearAlwaysShown?: boolean
  autoFocus?: boolean
  className?: string
}

/** The text search of the board. Clearing keeps focus in the field. */
export function BoardSearchField(_props: BoardSearchFieldProps): ReactNode {
  throw new Error('not implemented')
}
