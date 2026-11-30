import { describe, expect, it } from 'vitest'
import { sampleCard, sampleCardLabels } from '../testing/sampleCards'
import type { CardDetail, CardLabel } from '../types'
import {
  cardDetailReducer,
  initialCardDetailState,
  type CardDetailAction,
  type CardDetailState,
} from './cardDetailReducer'

const { api, mobile, web } = sampleCardLabels
const Api: CardLabel = { ...api, name: 'Api' }

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const child of Object.values(value)) deepFreeze(child)
  }
  return value
}

/** A frozen copy, so a reducer that mutates its input throws. */
const frozen = (state: CardDetailState): CardDetailState =>
  deepFreeze(structuredClone(state))

const card: CardDetail = { ...sampleCard, labels: [api, mobile] }

const loaded = (changes: Partial<CardDetailState> = {}): CardDetailState =>
  frozen({
    ...initialCardDetailState,
    load: { status: 'loaded', card },
    draft: {
      title: card.title,
      description: card.description,
      labels: card.labels,
    },
    ...changes,
  })

const withDraft = (
  changes: Partial<NonNullable<CardDetailState['draft']>>,
  state: Partial<CardDetailState> = {},
) =>
  loaded({
    draft: {
      title: card.title,
      description: card.description,
      labels: card.labels,
      ...changes,
    },
    ...state,
  })

const reduce = (state: CardDetailState, ...actions: CardDetailAction[]) =>
  actions.reduce(cardDetailReducer, state)

describe('cardDetailReducer', () => {
  // tests.md: web-card-detail-ui C18
  it('starts loading without a draft', () => {
    expect(initialCardDetailState).toEqual({
      load: { status: 'loading' },
      draft: null,
      showErrors: false,
      saving: false,
      dialog: null,
      serverErrors: { title: null, description: null },
    })
  })

  // tests.md: web-card-detail-ui C18
  it.each<CardDetailAction>([
    { type: 'titleChange', value: 'X' },
    { type: 'labelsChange', labels: [web] },
    { type: 'save' },
    { type: 'deleteClick' },
  ])('ignores $type before the card has loaded', (action) => {
    const state = frozen(initialCardDetailState)

    expect(cardDetailReducer(state, action)).toEqual(initialCardDetailState)
  })

  // tests.md: web-card-detail-ui C19
  it('replaces only the title with the raw text', () => {
    const state = loaded()

    const next = cardDetailReducer(state, { type: 'titleChange', value: ' X ' })

    expect(next.draft).toEqual({
      title: ' X ',
      description: card.description,
      labels: [api, mobile],
    })
    expect(state.draft?.title).toBe(card.title)
  })

  // tests.md: web-card-detail-ui C19
  it('replaces only the description with the raw text', () => {
    const state = loaded()

    const next = cardDetailReducer(state, {
      type: 'descriptionChange',
      value: ' New text ',
    })

    expect(next.draft).toEqual({
      title: card.title,
      description: ' New text ',
      labels: [api, mobile],
    })
    expect(state.draft?.description).toBe(card.description)
  })

  // tests.md: web-card-detail-ui C20
  it('replaces the labels and sorts them', () => {
    const state = loaded()

    expect(
      cardDetailReducer(state, {
        type: 'labelsChange',
        labels: [web, Api, mobile],
      }).draft?.labels,
    ).toEqual([Api, mobile, web])
    expect(
      cardDetailReducer(state, { type: 'labelsChange', labels: [] }).draft
        ?.labels,
    ).toEqual([])
  })

  // tests.md: web-card-detail-ui C21
  it('only turns on showErrors when Save finds a field error', () => {
    const next = cardDetailReducer(withDraft({ title: '' }), { type: 'save' })

    expect(next.showErrors).toBe(true)
    expect(next.saving).toBe(false)
  })

  // tests.md: web-card-detail-ui C21
  it('turns on showErrors and starts saving a valid change', () => {
    const next = cardDetailReducer(withDraft({ title: 'Fix login' }), {
      type: 'save',
    })

    expect(next.showErrors).toBe(true)
    expect(next.saving).toBe(true)
  })

  // tests.md: web-card-detail-ui C22
  it('keeps showErrors on after an edit', () => {
    const next = cardDetailReducer(
      withDraft({ title: '' }, { showErrors: true }),
      { type: 'titleChange', value: 'Fix login' },
    )

    expect(next.showErrors).toBe(true)
  })

  // tests.md: web-card-detail-ui C23
  it.each<CardDetailAction>([
    { type: 'titleChange', value: 'X' },
    { type: 'close' },
    { type: 'deleteClick' },
    { type: 'save' },
  ])('ignores $type while saving', (action) => {
    const state = withDraft({ title: 'Fix login' }, { saving: true })

    expect(cardDetailReducer(state, action)).toEqual(state)
  })

  // tests.md: web-card-detail-ui C23
  it.each<CardDetailAction>([{ type: 'deleteCancel' }, { type: 'close' }])(
    'ignores $type while deleting',
    (action) => {
      const state = loaded({ dialog: { kind: 'delete', deleting: true } })

      expect(cardDetailReducer(state, action)).toEqual(state)
    },
  )

  // tests.md: web-card-detail-ui C24
  it('opens the discard dialog on close with changes and keeps the draft on discardCancel', () => {
    const state = withDraft({ description: 'New text' })

    const asking = cardDetailReducer(state, { type: 'close' })
    expect(asking.dialog).toEqual({ kind: 'discard', reason: 'close' })

    const kept = cardDetailReducer(asking, { type: 'discardCancel' })
    expect(kept.dialog).toBeNull()
    expect(kept.draft).toEqual(state.draft)
  })

  // tests.md: web-card-detail-ui C24
  it('opens, confirms and cancels the delete dialog', () => {
    const opened = cardDetailReducer(loaded(), { type: 'deleteClick' })
    expect(opened.dialog).toEqual({ kind: 'delete', deleting: false })

    expect(cardDetailReducer(opened, { type: 'deleteConfirm' }).dialog).toEqual(
      { kind: 'delete', deleting: true },
    )
    expect(cardDetailReducer(opened, { type: 'deleteCancel' }).dialog).toBe(
      null,
    )
  })

  // tests.md: web-card-detail-ui C25
  it.each<CardDetailAction>([
    { type: 'deleteConfirm' },
    { type: 'discardConfirm' },
    { type: 'discardCancel' },
  ])('ignores $type without a matching dialog', (action) => {
    const state = loaded()

    expect(cardDetailReducer(state, action)).toEqual(state)
  })

  // tests.md: web-card-detail-ui C25
  it('treats a second deleteConfirm like the first', () => {
    const once = reduce(
      loaded(),
      { type: 'deleteClick' },
      { type: 'deleteConfirm' },
    )

    expect(cardDetailReducer(frozen(once), { type: 'deleteConfirm' })).toEqual(
      once,
    )
  })

  // tests.md: web-card-detail-ui C44
  it('stores server field errors and clears each on a change to its own field', () => {
    const state = withDraft({ title: 'Fix login' }, { saving: true })
    const titleError = { field: 'title' as const, code: 'TOO_LONG', max: 150 }
    const descriptionError = {
      field: 'description' as const,
      code: 'INVALID_CHARACTER',
    }

    const failed = cardDetailReducer(state, {
      type: 'saveFailed',
      error: { kind: 'invalid', fields: [titleError, descriptionError] },
    })
    expect(failed.saving).toBe(false)
    expect(failed.showErrors).toBe(true)
    expect(failed.serverErrors).toEqual({
      title: titleError,
      description: descriptionError,
    })
    expect(failed.draft).toEqual(state.draft)

    const afterLabels = cardDetailReducer(frozen(failed), {
      type: 'labelsChange',
      labels: [api],
    })
    expect(afterLabels.serverErrors).toEqual(failed.serverErrors)

    const afterTitle = cardDetailReducer(frozen(failed), {
      type: 'titleChange',
      value: 'Fix login!',
    })
    expect(afterTitle.serverErrors).toEqual({
      title: null,
      description: descriptionError,
    })

    const afterDescription = cardDetailReducer(frozen(afterTitle), {
      type: 'descriptionChange',
      value: 'Text',
    })
    expect(afterDescription.serverErrors).toEqual({
      title: null,
      description: null,
    })
  })

  // tests.md: web-card-detail-ui C44
  it('keeps the draft and server errors when a save fails for another reason', () => {
    const state = withDraft({ title: 'Fix login' }, { saving: true })

    const next = cardDetailReducer(state, {
      type: 'saveFailed',
      error: { kind: 'other' },
    })

    expect(next.saving).toBe(false)
    expect(next.draft).toEqual(state.draft)
    expect(next.serverErrors).toEqual(state.serverErrors)
  })

  // tests.md: web-card-detail-ui C45
  it('starts the draft from a loaded card with sorted labels', () => {
    const fromServer: CardDetail = { ...sampleCard, labels: [web, Api] }

    const next = cardDetailReducer(frozen(initialCardDetailState), {
      type: 'loaded',
      card: fromServer,
    })

    expect(next.load).toEqual({
      status: 'loaded',
      card: {
        ...fromServer,
        labels: expect.arrayContaining([web, Api]),
      },
    })
    expect(next.draft).toEqual({
      title: fromServer.title,
      description: fromServer.description,
      labels: [Api, web],
    })
  })

  // tests.md: web-card-detail-ui C45
  it('shows the load error and loads again on retryLoad', () => {
    const failed = cardDetailReducer(frozen(initialCardDetailState), {
      type: 'loadFailed',
    })
    expect(failed.load).toEqual({ status: 'error' })
    expect(failed.draft).toBeNull()

    expect(
      cardDetailReducer(frozen(failed), { type: 'retryLoad' }).load,
    ).toEqual({ status: 'loading' })
  })

  // tests.md: web-card-detail-ui C45
  it('ignores retryLoad once the card has loaded', () => {
    const state = withDraft({ title: 'Fix login' })

    expect(cardDetailReducer(state, { type: 'retryLoad' })).toEqual(state)
  })
})
