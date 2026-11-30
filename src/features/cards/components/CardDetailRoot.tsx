import type { ReactNode, Ref } from 'react'
import type { CardDetail, CardLabel } from '../types'

/** Where the card is. The host passes it. */
export type CardDetailPlace = {
  /** For example "CRD". */
  boardKey: string
  /** For example "Cardigan v1". */
  boardName: string
  /** For example "In progress". */
  columnName: string
}

export type LabelsFieldSlotProps = {
  /** The draft's labels, sorted. */
  labels: CardLabel[]
  /** Replaces the draft's labels. Also called when the field drops a label that no longer exists. */
  onChange: (labels: CardLabel[]) => void
  /** True while saving or deleting. */
  disabled: boolean
  /** Leaves the card detail without asking, for "Manage labels" / "Go to Labels". Calls `onClose` of the Root. */
  onLeaveWithoutSaving: () => void
}

export type CardDetailCallbacks = {
  /** The card detail wants to close: after Cancel/close/Escape/outside click (with Discard if needed), after Save without changes, or via `onLeaveWithoutSaving`. */
  onClose: () => void
  /** A save succeeded. The Root has closed itself logically; the host removes it. */
  onSaved: (card: CardDetail) => void
  /** A delete succeeded or the card was already gone on delete. */
  onDeleted: (cardId: string) => void
  /** Load or save found that the card no longer exists. The toast has already been shown. */
  onGone: (cardId: string) => void
}

export type CardDetailLeaveGuard = {
  /** Resolves true when the card detail may be left: no unsaved changes, or the user chose "Discard". False on "Keep editing". */
  requestLeave: () => Promise<boolean>
}

export type CardDetailRootProps = CardDetailCallbacks & {
  boardId: string
  cardId: string
  place: CardDetailPlace
  renderLabelsField: (props: LabelsFieldSlotProps) => ReactNode
  /** The host calls `requestLeave` before opening another card or navigating. */
  leaveGuardRef?: Ref<CardDetailLeaveGuard>
}

/**
 * The card detail: a `Panel` for `AppLayout`'s panel slot and its dialogs. Needs
 * `CardsDataAccessProvider`, a `QueryClientProvider` and a `ToastProvider` around it. The host renders
 * it with `key={`${boardId}/${cardId}`}` and unmounts it on any callback; exactly one callback is
 * called per close. Pointer downs on elements marked `data-card-detail-ignore-outside` (card tiles)
 * don't count as outside clicks, so the host should call `requestLeave` for those.
 */
export function CardDetailRoot(_props: CardDetailRootProps): ReactNode {
  throw new Error('not implemented')
}
