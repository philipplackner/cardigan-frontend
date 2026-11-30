import type { TextError } from '@/core/utils/text'
import type { CardDetail, CardLabel, CardUpdate } from '../types'

/** The edited title, description and labels of a card, held until Save. */
export type CardDraft = {
  title: string
  description: string
  labels: CardLabel[]
}

export function draftFromCard(_card: CardDetail): CardDraft {
  throw new Error('not implemented')
}

/** Compares normalized title and description, and the label sets by ID with order ignored. */
export function hasUnsavedChanges(
  _card: CardDetail,
  _draft: CardDraft,
): boolean {
  throw new Error('not implemented')
}

/** The client checks of the draft's title and description. */
export function fieldErrors(_draft: CardDraft): {
  title: TextError | null
  description: TextError | null
} {
  throw new Error('not implemented')
}

/** What a save sends: normalized title and description, and the label IDs. */
export function toCardUpdate(_draft: CardDraft): CardUpdate {
  throw new Error('not implemented')
}
