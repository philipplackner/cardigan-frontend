import { describe, expect, it } from 'vitest'
import { LabelsError, type Label, type LabelsErrorKind } from '../types'
import { createInMemoryLabelsDataAccess } from './createInMemoryLabelsDataAccess'
import { sampleLabels } from './sampleLabels'

const label = (name: string, id = name): Label => ({ id, name, color: 'blue' })
const names = (labels: readonly Label[]) => labels.map((each) => each.name)

async function rejection(promise: Promise<unknown>): Promise<LabelsErrorKind> {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  )
  expect(error).toBeInstanceOf(LabelsError)
  return (error as LabelsError).error
}

describe('createInMemoryLabelsDataAccess', () => {
  // tests.md: web-labels-ui C26
  it('lists labels by folded name in code point order', async () => {
    const fake = createInMemoryLabelsDataAccess(
      ['Zebra', 'Äpfel', 'apple'].map((n) => label(n)),
    )

    expect(names(await fake.listLabels())).toEqual(['apple', 'Zebra', 'Äpfel'])
  })

  // tests.md: web-labels-ui C26
  it('stores the seven sample labels by default', async () => {
    const listed = await createInMemoryLabelsDataAccess().listLabels()

    expect(names(listed)).toEqual([
      'api',
      'bug',
      'design',
      'docs',
      'infra',
      'mobile',
      'web',
    ])
    expect(listed).toEqual(sampleLabels)
  })

  describe('createLabel', () => {
    // tests.md: web-labels-ui C27
    it('stores and returns the normalized name at its sorted position', async () => {
      const fake = createInMemoryLabelsDataAccess(
        ['api', 'web'].map((n) => label(n)),
      )

      const created = await fake.createLabel({
        name: '  backend ',
        color: 'violet',
      })

      expect(created).toMatchObject({ name: 'backend', color: 'violet' })
      expect(names(await fake.listLabels())).toEqual(['api', 'backend', 'web'])
    })

    // tests.md: web-labels-ui C27
    it('rejects a name that clashes after full case folding and stores nothing', async () => {
      const fake = createInMemoryLabelsDataAccess([label('Straße')])

      const error = await rejection(
        fake.createLabel({ name: 'STRASSE', color: 'red' }),
      )

      expect(error).toEqual({
        kind: 'invalid',
        fields: [{ field: 'name', code: 'ALREADY_USED' }],
      })
      expect(names(fake.labels())).toEqual(['Straße'])
    })

    // tests.md: web-labels-ui C27
    it.each<[string, LabelsErrorKind]>([
      [
        'a'.repeat(31),
        {
          kind: 'invalid',
          fields: [{ field: 'name', code: 'TOO_LONG', max: 30 }],
        },
      ],
      [
        '   ',
        { kind: 'invalid', fields: [{ field: 'name', code: 'REQUIRED' }] },
      ],
      [
        'a\tb',
        {
          kind: 'invalid',
          fields: [{ field: 'name', code: 'INVALID_CHARACTER' }],
        },
      ],
    ])('rejects the name %j with a field error', async (name, expected) => {
      const fake = createInMemoryLabelsDataAccess([])

      expect(await rejection(fake.createLabel({ name, color: 'red' }))).toEqual(
        expected,
      )
      expect(fake.labels()).toEqual([])
    })
  })

  describe('updateLabel and deleteLabel', () => {
    const seed = [label('api', 'a'), label('bug', 'b')]

    // tests.md: web-labels-ui C28
    it('lets a label take a case variant of its own name', async () => {
      const fake = createInMemoryLabelsDataAccess(seed)

      const updated = await fake.updateLabel('b', { name: 'Bug' })

      expect(updated).toEqual({ id: 'b', name: 'Bug', color: 'blue' })
    })

    // tests.md: web-labels-ui C28
    it('rejects the name of another label', async () => {
      const fake = createInMemoryLabelsDataAccess(seed)

      expect(await rejection(fake.updateLabel('b', { name: 'API' }))).toEqual({
        kind: 'invalid',
        fields: [{ field: 'name', code: 'ALREADY_USED' }],
      })
      expect(names(fake.labels())).toEqual(['api', 'bug'])
    })

    // tests.md: web-labels-ui C28
    it('keeps the name when only the color changes', async () => {
      const fake = createInMemoryLabelsDataAccess(seed)

      const updated = await fake.updateLabel('b', { color: 'teal' })

      expect(updated).toEqual({ id: 'b', name: 'bug', color: 'teal' })
    })

    // tests.md: web-labels-ui C28
    it('rejects a second delete and an update of an unknown ID with notFound', async () => {
      const fake = createInMemoryLabelsDataAccess(seed)

      await fake.deleteLabel('b')

      expect(await rejection(fake.deleteLabel('b'))).toEqual({
        kind: 'notFound',
      })
      expect(
        await rejection(fake.updateLabel('missing', { name: 'x' })),
      ).toEqual({ kind: 'notFound' })
      expect(names(fake.labels())).toEqual(['api'])
    })
  })

  describe('controls', () => {
    // tests.md: web-labels-ui C29
    it('fails only the next call of the given method', async () => {
      const fake = createInMemoryLabelsDataAccess()
      fake.failNext('listLabels', { kind: 'other' })

      expect(await rejection(fake.listLabels())).toEqual({ kind: 'other' })
      await expect(fake.listLabels()).resolves.toHaveLength(7)
    })

    // tests.md: web-labels-ui C29
    it('keeps a held call pending until released', async () => {
      const fake = createInMemoryLabelsDataAccess([])
      const release = fake.holdNext('createLabel')
      let settled = false

      const pending = fake
        .createLabel({ name: 'backend', color: 'red' })
        .finally(() => (settled = true))
      await new Promise((resolve) => setTimeout(resolve, 0))

      expect(settled).toBe(false)
      release()
      await expect(pending).resolves.toMatchObject({ name: 'backend' })
    })

    // tests.md: web-labels-ui C29
    it('stores the next create and then rejects it with other', async () => {
      const fake = createInMemoryLabelsDataAccess([])
      fake.applyThenFailNextCreate()

      expect(
        await rejection(fake.createLabel({ name: 'infra', color: 'red' })),
      ).toEqual({ kind: 'other' })
      expect(names(fake.labels())).toEqual(['infra'])
    })

    // tests.md: web-labels-ui C29
    it('counts the calls of each method, failed ones included', async () => {
      const fake = createInMemoryLabelsDataAccess()
      fake.failNext('createLabel', { kind: 'other' })

      await fake.listLabels()
      await fake.listLabels()
      await fake.createLabel({ name: 'x', color: 'red' }).catch(() => {})

      expect(fake.calls('listLabels')).toBe(2)
      expect(fake.calls('createLabel')).toBe(1)
      expect(fake.calls('updateLabel')).toBe(0)
      expect(fake.calls('deleteLabel')).toBe(0)
    })

    // tests.md: web-labels-ui C29
    it('returns copies and replaces its labels on reset', async () => {
      const fake = createInMemoryLabelsDataAccess([label('api')])

      const listed = await fake.listLabels()
      listed[0]!.name = 'changed'
      fake.labels()[0]!.name = 'changed too'

      expect(names(fake.labels())).toEqual(['api'])
      fake.reset([label('web')])
      expect(names(fake.labels())).toEqual(['web'])
    })
  })
})
