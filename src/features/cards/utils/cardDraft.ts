import { checkCardTitle } from '@/core/utils/cardText'
import { normalizeText, type TextError } from '@/core/utils/text'
import type { CardDetail, CardLabel, CardUpdate } from '../types'
import { checkCardDescription } from './cardText'

/** The edited title, description and labels of a card, held until Save. */
export type CardDraft = {
  title: string
  description: string
  labels: CardLabel[]
}

export function draftFromCard(card: CardDetail): CardDraft {
  return {
    title: card.title,
    description: card.description,
    labels: [...card.labels],
  }
}

function sameLabelIds(a: readonly CardLabel[], b: readonly CardLabel[]) {
  const ids = new Set(a.map((label) => label.id))
  return (
    ids.size === new Set(b.map((label) => label.id)).size &&
    b.every((label) => ids.has(label.id))
  )
}

/** Compares normalized title and description, and the label sets by ID with order ignored. */
export function hasUnsavedChanges(card: CardDetail, draft: CardDraft): boolean {
  return (
    normalizeText(draft.title, 'singleLine') !==
      normalizeText(card.title, 'singleLine') ||
    normalizeText(draft.description, 'multiLine') !==
      normalizeText(card.description, 'multiLine') ||
    !sameLabelIds(card.labels, draft.labels)
  )
}

/** The client checks of the draft's title and description. */
export function fieldErrors(draft: CardDraft): {
  title: TextError | null
  description: TextError | null
} {
  return {
    title: checkCardTitle(draft.title).error,
    description: checkCardDescription(draft.description).error,
  }
}

/** What a save sends: normalized title and description, and the label IDs. */
export function toCardUpdate(draft: CardDraft): CardUpdate {
  return {
    title: checkCardTitle(draft.title).value,
    description: checkCardDescription(draft.description).value,
    labelIds: draft.labels.map((label) => label.id),
  }
}
