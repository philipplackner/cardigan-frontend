import type { LabelColor } from '@/core/ui'

/** A label on a card. */
export type CardLabel = { id: string; name: string; color: LabelColor }

/** A card as the card detail shows it. Labels are sorted per shared `domain-card`. */
export type CardDetail = {
  id: string
  number: number
  title: string
  description: string
  labels: CardLabel[]
  createdAt: Date
  updatedAt: Date
}

/** What a save sends. `title` and `description` are normalized. */
export type CardUpdate = {
  title: string
  description: string
  labelIds: string[]
}

/** A field error from the server, as in shared `api-errors` › Field error codes. */
export type CardFieldError = {
  field: 'title' | 'description'
  /** REQUIRED, TOO_LONG, INVALID_CHARACTER, or a code this client doesn't know. */
  code: string
  max?: number
}

export type CardsErrorKind =
  /** 404 with the code NOT_FOUND. */
  | { kind: 'notFound' }
  /** 400 with field errors. */
  | { kind: 'invalid'; fields: CardFieldError[] }
  /** Network failure, 5xx and anything else. */
  | { kind: 'other' }

/** How a `CardsDataAccess` call fails. */
export class CardsError extends Error {
  readonly error: CardsErrorKind

  constructor(error: CardsErrorKind) {
    super(`Cards request failed: ${error.kind}`)
    this.name = 'CardsError'
    this.error = error
  }
}

/** The card calls the card detail needs. Every method rejects with a `CardsError`. */
export type CardsDataAccess = {
  loadCard(boardId: string, cardId: string): Promise<CardDetail>
  /** Replaces title, description and the label set. Resolves with the stored card. */
  updateCard(
    boardId: string,
    cardId: string,
    update: CardUpdate,
  ): Promise<CardDetail>
  deleteCard(boardId: string, cardId: string): Promise<void>
}
