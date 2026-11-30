import { CARD_TITLE_MAX } from '@/core/utils/cardText'
import { compareFoldedNames } from '@/core/utils/foldCase'
import { checkText, type TextKind } from '@/core/utils/text'
import {
  CardsError,
  type CardDetail,
  type CardFieldError,
  type CardLabel,
  type CardsDataAccess,
  type CardsErrorKind,
} from '../types'
import { CARD_DESCRIPTION_MAX } from '../utils/cardText'
import { sampleCard, sampleCardLabels } from './sampleCards'

export type CardsMethod = keyof CardsDataAccess

/**
 * A `CardsDataAccess` for tests and the preview page that keeps cards in memory and behaves like the
 * backend: it normalizes and validates title and description, sorts labels by folded name, bumps
 * `updatedAt` on every update and rejects unknown card IDs with `notFound`. Board IDs are recorded
 * but not checked.
 */
export type InMemoryCardsDataAccess = CardsDataAccess & {
  /** The next call of `method` rejects with `error` without changing anything. */
  failNext(method: CardsMethod, error: CardsErrorKind): void
  /** The next call of `method` waits until the returned function is called. */
  holdNext(method: CardsMethod): () => void
  /** The argument lists of every call of `method`, in call order, recorded when the call starts. */
  calls(method: CardsMethod): unknown[][]
  /** A copy of the stored card, or `undefined` once it is deleted or removed. */
  stored(cardId: string): CardDetail | undefined
  /** Deletes the card as another device would, without recording a call. */
  removeCard(cardId: string): void
}

type InMemoryOptions = {
  /** The stored cards. Defaults to the sample card CRD-109. */
  cards?: readonly CardDetail[]
  /** Delay before every call resolves, for the preview page. */
  delayMs?: number
}

const copyCard = (card: CardDetail): CardDetail => ({
  ...card,
  labels: card.labels.map((label) => ({ ...label })),
  createdAt: new Date(card.createdAt),
  updatedAt: new Date(card.updatedAt),
})

const sortLabels = (labels: readonly CardLabel[]) =>
  [...labels].sort((a, b) => compareFoldedNames(a.name, b.name))

function checkField(
  field: CardFieldError['field'],
  value: string,
  kind: TextKind,
  max: number,
  required: boolean,
): { value: string; error: CardFieldError | null } {
  const check = checkText(value, { kind, max })
  if (check.error === null) return { value: check.value, error: null }
  if (check.error === 'EMPTY') {
    return {
      value: check.value,
      error: required ? { field, code: 'REQUIRED' } : null,
    }
  }
  if (check.error === 'TOO_LONG') {
    return { value: check.value, error: { field, code: 'TOO_LONG', max } }
  }
  return { value: check.value, error: { field, code: check.error } }
}

export function createInMemoryCardsDataAccess({
  cards = [sampleCard],
  delayMs = 0,
}: InMemoryOptions = {}): InMemoryCardsDataAccess {
  const store = new Map(cards.map((card) => [card.id, copyCard(card)]))
  const knownLabels = new Map<string, CardLabel>()
  for (const label of [
    ...Object.values(sampleCardLabels),
    ...cards.flatMap((card) => card.labels),
  ]) {
    knownLabels.set(label.id, { ...label })
  }
  const failures = new Map<CardsMethod, CardsErrorKind>()
  const holds = new Map<CardsMethod, Promise<void>>()
  const recorded: Record<CardsMethod, unknown[][]> = {
    loadCard: [],
    updateCard: [],
    deleteCard: [],
  }

  async function start(method: CardsMethod, args: unknown[]) {
    recorded[method].push(args)
    const hold = holds.get(method)
    holds.delete(method)
    if (hold) await hold
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
    const failure = failures.get(method)
    failures.delete(method)
    if (failure) throw new CardsError(failure)
  }

  function cardOf(cardId: string) {
    const card = store.get(cardId)
    if (!card) throw new CardsError({ kind: 'notFound' })
    return card
  }

  return {
    failNext(method, error) {
      failures.set(method, error)
    },
    holdNext(method) {
      let release!: () => void
      holds.set(method, new Promise<void>((resolve) => (release = resolve)))
      return () => release()
    },
    calls(method) {
      return recorded[method].map((args) => [...args])
    },
    stored(cardId) {
      const card = store.get(cardId)
      return card && copyCard(card)
    },
    removeCard(cardId) {
      store.delete(cardId)
    },

    async loadCard(boardId, cardId) {
      await start('loadCard', [boardId, cardId])
      return copyCard(cardOf(cardId))
    },

    async updateCard(boardId, cardId, update) {
      await start('updateCard', [boardId, cardId, update])
      const card = cardOf(cardId)
      const title = checkField(
        'title',
        update.title,
        'singleLine',
        CARD_TITLE_MAX,
        true,
      )
      const description = checkField(
        'description',
        update.description,
        'multiLine',
        CARD_DESCRIPTION_MAX,
        false,
      )
      const fields = [title.error, description.error].filter(
        (error): error is CardFieldError => error !== null,
      )
      if (fields.length > 0) {
        throw new CardsError({ kind: 'invalid', fields })
      }
      const labels = [...new Set(update.labelIds)]
        .map((id) => knownLabels.get(id))
        .filter((label): label is CardLabel => label !== undefined)
      const updated: CardDetail = {
        ...card,
        title: title.value,
        description: description.value,
        labels: sortLabels(labels),
        updatedAt: new Date(),
      }
      store.set(cardId, updated)
      return copyCard(updated)
    },

    async deleteCard(boardId, cardId) {
      await start('deleteCard', [boardId, cardId])
      cardOf(cardId)
      store.delete(cardId)
    },
  }
}
