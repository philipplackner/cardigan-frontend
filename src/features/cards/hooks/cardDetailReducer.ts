import type {
  CardDetail,
  CardFieldError,
  CardLabel,
  CardsErrorKind,
} from '../types'
import type { CardDraft } from '../utils/cardDraft'

export type CardDetailLoad =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'loaded'; card: CardDetail }

export type CardDetailDialog =
  | null
  | { kind: 'discard'; reason: 'close' | 'leave' }
  | { kind: 'delete'; deleting: boolean }

export type CardDetailState = {
  load: CardDetailLoad
  /** Null until the card is loaded. */
  draft: CardDraft | null
  /** True after the first Save. */
  showErrors: boolean
  saving: boolean
  dialog: CardDetailDialog
  /** Field errors from the last save. Each clears on the next change to its field (D16). */
  serverErrors: {
    title: CardFieldError | null
    description: CardFieldError | null
  }
}

export type CardDetailAction =
  | { type: 'titleChange'; value: string }
  | { type: 'descriptionChange'; value: string }
  | { type: 'labelsChange'; labels: CardLabel[] }
  | { type: 'save' }
  /** Close button, Escape, Cancel, outside click. */
  | { type: 'close' }
  | { type: 'retryLoad' }
  | { type: 'deleteClick' }
  | { type: 'deleteConfirm' }
  | { type: 'deleteCancel' }
  | { type: 'discardConfirm' }
  | { type: 'discardCancel' }
  | { type: 'leaveWithoutSaving' }
  | { type: 'loaded'; card: CardDetail }
  | { type: 'loadFailed' }
  | { type: 'saveSucceeded'; card: CardDetail }
  | { type: 'saveFailed'; error: CardsErrorKind }
  | { type: 'deleteFailed' }

export const initialCardDetailState: CardDetailState = {
  load: { status: 'loading' },
  draft: null,
  showErrors: false,
  saving: false,
  dialog: null,
  serverErrors: { title: null, description: null },
}

export function cardDetailReducer(
  _state: CardDetailState,
  _action: CardDetailAction,
): CardDetailState {
  throw new Error('not implemented')
}
