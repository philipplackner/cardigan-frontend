import type { ReactNode } from 'react'
import type {
  CardDetailAction,
  CardDetailState,
} from '../hooks/cardDetailReducer'
import type { CardDetailPlace, LabelsFieldSlotProps } from './CardDetailRoot'

export type CardDetailScreenProps = {
  state: CardDetailState
  place: CardDetailPlace
  onAction: (action: CardDetailAction) => void
  /** Renders the Labels field. Not called while loading or after a load failure. */
  renderLabelsField: (props: LabelsFieldSlotProps) => ReactNode
}

/** The card detail panel and its dialogs, rendered from `CardDetailState` only. */
export function CardDetailScreen(_props: CardDetailScreenProps): ReactNode {
  throw new Error('not implemented')
}
