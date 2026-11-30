import type { CardDetailCallbacks } from '../components/CardDetailRoot'
import type { CardDetailAction, CardDetailState } from './cardDetailReducer'

export type CardDetailViewModel = {
  state: CardDetailState
  onAction: (action: CardDetailAction) => void
  /** See `CardDetailLeaveGuard.requestLeave`. */
  requestLeave: () => Promise<boolean>
}

/** Loads, saves and deletes the card and holds the draft. Calls exactly one callback per close. */
export function useCardDetailViewModel(
  _boardId: string,
  _cardId: string,
  _callbacks: CardDetailCallbacks,
): CardDetailViewModel {
  throw new Error('not implemented')
}
