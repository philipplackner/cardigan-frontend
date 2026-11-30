import { afterEach, describe, expect, it, vi } from 'vitest'
import { CardsError, type CardsErrorKind } from '../types'
import { createInMemoryCardsDataAccess } from './createInMemoryCardsDataAccess'
import { sampleBoardId, sampleCard, sampleCardLabels } from './sampleCards'

const unknownId = '40000000-0000-4000-8000-000000000999'
const labelIds = sampleCard.labels.map((label) => label.id)

async function rejection(promise: Promise<unknown>): Promise<CardsErrorKind> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(CardsError)
  return (error as CardsError).error
}

afterEach(() => {
  vi.useRealTimers()
})

describe('createInMemoryCardsDataAccess', () => {
  // tests.md: web-card-detail-ui C27
  it('loads the sample card', async () => {
    const fake = createInMemoryCardsDataAccess()

    expect(await fake.loadCard(sampleBoardId, sampleCard.id)).toEqual(
      sampleCard,
    )
  })

  // tests.md: web-card-detail-ui C27
  it('stores the normalized title and bumps updatedAt on update', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-01T09:00:00Z'))
    const fake = createInMemoryCardsDataAccess()

    const updated = await fake.updateCard(sampleBoardId, sampleCard.id, {
      title: '  New ',
      description: sampleCard.description,
      labelIds,
    })

    expect(updated.title).toBe('New')
    expect(updated.updatedAt.getTime()).toBeGreaterThan(
      sampleCard.updatedAt.getTime(),
    )
    expect(updated.createdAt).toEqual(sampleCard.createdAt)
    expect(fake.stored(sampleCard.id)).toEqual(updated)
  })

  // tests.md: web-card-detail-ui C27
  it('rejects an empty title with a REQUIRED field error and stores nothing', async () => {
    const fake = createInMemoryCardsDataAccess()

    const error = await rejection(
      fake.updateCard(sampleBoardId, sampleCard.id, {
        title: '',
        description: sampleCard.description,
        labelIds,
      }),
    )

    expect(error).toEqual({
      kind: 'invalid',
      fields: [{ field: 'title', code: 'REQUIRED' }],
    })
    expect(fake.stored(sampleCard.id)).toEqual(sampleCard)
  })

  // tests.md: web-card-detail-ui C28
  it.each([
    [
      'loadCard',
      (fake: ReturnType<typeof createInMemoryCardsDataAccess>) =>
        fake.loadCard(sampleBoardId, unknownId),
    ],
    [
      'updateCard',
      (fake: ReturnType<typeof createInMemoryCardsDataAccess>) =>
        fake.updateCard(sampleBoardId, unknownId, {
          title: 'New',
          description: '',
          labelIds: [],
        }),
    ],
    [
      'deleteCard',
      (fake: ReturnType<typeof createInMemoryCardsDataAccess>) =>
        fake.deleteCard(sampleBoardId, unknownId),
    ],
  ])('rejects %s of an unknown card with notFound', async (_, call) => {
    const fake = createInMemoryCardsDataAccess()

    expect(await rejection(call(fake))).toEqual({ kind: 'notFound' })
  })

  // tests.md: web-card-detail-ui C28
  it('rejects loading a deleted card with notFound', async () => {
    const fake = createInMemoryCardsDataAccess()

    await fake.deleteCard(sampleBoardId, sampleCard.id)

    expect(
      await rejection(fake.loadCard(sampleBoardId, sampleCard.id)),
    ).toEqual({ kind: 'notFound' })
    expect(fake.stored(sampleCard.id)).toBeUndefined()
  })

  // tests.md: web-card-detail-ui C29
  it('fails only the next call with failNext', async () => {
    const fake = createInMemoryCardsDataAccess()
    const update = {
      title: 'Fix login',
      description: '',
      labelIds: [sampleCardLabels.api.id],
    }
    fake.failNext('updateCard', { kind: 'other' })

    expect(
      await rejection(fake.updateCard(sampleBoardId, sampleCard.id, update)),
    ).toEqual({ kind: 'other' })
    expect(fake.stored(sampleCard.id)?.title).toBe(sampleCard.title)
    expect(
      (await fake.updateCard(sampleBoardId, sampleCard.id, update)).title,
    ).toBe('Fix login')
  })

  // tests.md: web-card-detail-ui C29
  it('keeps the next call pending until holdNext is released', async () => {
    const fake = createInMemoryCardsDataAccess()
    const release = fake.holdNext('deleteCard')
    let settled = false

    const deleting = fake
      .deleteCard(sampleBoardId, sampleCard.id)
      .then(() => (settled = true))
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(settled).toBe(false)
    expect(fake.stored(sampleCard.id)).toBeDefined()

    release()
    await deleting
    expect(settled).toBe(true)
    expect(fake.stored(sampleCard.id)).toBeUndefined()
  })

  // tests.md: web-card-detail-ui C29
  it('records the argument lists of every call in order', async () => {
    const fake = createInMemoryCardsDataAccess()

    await fake.loadCard(sampleBoardId, sampleCard.id)
    await rejection(fake.loadCard('other-board', unknownId))

    expect(fake.calls('loadCard')).toEqual([
      [sampleBoardId, sampleCard.id],
      ['other-board', unknownId],
    ])
    expect(fake.calls('deleteCard')).toEqual([])
  })
})
