import { describe, expect, it } from 'vitest'
import { sampleCard, sampleCardLabels } from '../testing/sampleCards'
import type { CardDetail } from '../types'
import {
  draftFromCard,
  fieldErrors,
  hasUnsavedChanges,
  toCardUpdate,
  type CardDraft,
} from './cardDraft'

const { api, mobile, web, bug } = sampleCardLabels

const card: CardDetail = {
  ...sampleCard,
  title: 'Release',
  description: 'a\nb',
  labels: [api, mobile],
}

const draft = (changes: Partial<CardDraft> = {}): CardDraft => ({
  ...draftFromCard(card),
  ...changes,
})

describe('draftFromCard and hasUnsavedChanges', () => {
  // tests.md: web-card-detail-ui C10
  it('starts the draft as the card, without unsaved changes', () => {
    expect(draftFromCard(card)).toEqual({
      title: 'Release',
      description: 'a\nb',
      labels: [api, mobile],
    })
    expect(hasUnsavedChanges(card, draftFromCard(card))).toBe(false)
  })

  // tests.md: web-card-detail-ui C11
  it.each([
    ['title with surrounding spaces', { title: '  Release  ' }],
    ['title with an ideographic space', { title: 'Release　' }],
    ['description with CRLF', { description: 'a\r\nb' }],
    ['description with a lone CR', { description: 'a\rb' }],
  ])('does not count a %s as a change', (_, changes) => {
    expect(hasUnsavedChanges(card, draft(changes))).toBe(false)
  })

  // tests.md: web-card-detail-ui C11
  it('compares titles after NFC normalization', () => {
    const nfcCard = { ...card, title: 'é' }

    expect(
      hasUnsavedChanges(nfcCard, {
        ...draftFromCard(nfcCard),
        title: 'é',
      }),
    ).toBe(false)
  })

  // tests.md: web-card-detail-ui C12
  it.each([
    ['a title differing only in case', { title: 'release' }],
    ['an added word in the description', { description: 'a\nb more' }],
    ['an empty title', { title: '' }],
  ])('counts %s as a change', (_, changes) => {
    expect(hasUnsavedChanges(card, draft(changes))).toBe(true)
  })

  // tests.md: web-card-detail-ui C13
  it.each([
    ['the same IDs in another order', [mobile, api], false],
    [
      'the same IDs with a renamed and recolored label',
      [{ ...api, name: 'API v2', color: 'red' as const }, mobile],
      false,
    ],
    ['one added ID', [api, mobile, web], true],
    ['one removed ID', [api], true],
    ['one ID swapped for another', [api, bug], true],
  ])('compares labels as a set of IDs: %s', (_, labels, expected) => {
    expect(hasUnsavedChanges(card, draft({ labels }))).toBe(expected)
  })
})

describe('fieldErrors', () => {
  // tests.md: web-card-detail-ui C14
  it.each([
    ['', 'EMPTY'],
    [' 　 ', 'EMPTY'],
    ['a', null],
    ['a'.repeat(200), null],
    ['a'.repeat(201), 'TOO_LONG'],
    ['😀'.repeat(200), null],
    ['😀'.repeat(201), 'TOO_LONG'],
    [`  ${'a'.repeat(200)}  `, null],
    ['Fix\tlogin', 'INVALID_CHARACTER'],
  ])('checks the title %j: %s', (title, expected) => {
    expect(fieldErrors(draft({ title })).title).toBe(expected)
  })

  // tests.md: web-card-detail-ui C15
  it.each(['Fix\nlogin', 'Fix\r\nlogin', 'a\u0000b', 'a\uD83Db'])(
    'rejects the title %j as an invalid character',
    (title) => {
      expect(fieldErrors(draft({ title })).title).toBe('INVALID_CHARACTER')
    },
  )

  // tests.md: web-card-detail-ui C15
  it('allows U+007F in the title', () => {
    expect(fieldErrors(draft({ title: 'a\u007Fb' })).title).toBeNull()
  })

  // tests.md: web-card-detail-ui C16
  it.each([
    ['', null],
    [' \n ', null],
    ['a'.repeat(10000), null],
    ['a'.repeat(10001), 'TOO_LONG'],
    [`${'a'.repeat(10000)}\n\n`, null],
    ['One\n\nTwo\tthree\r\nfour', null],
    ['a\u0000b', 'INVALID_CHARACTER'],
    ['a\uDC00b', 'INVALID_CHARACTER'],
  ])('checks the description %#: %s', (description, expected) => {
    expect(fieldErrors(draft({ description })).description).toBe(expected)
  })
})

describe('toCardUpdate', () => {
  // tests.md: web-card-detail-ui C17
  it('sends the normalized title and description and the label IDs', () => {
    const update = toCardUpdate({
      title: '  Fix login ',
      description: '\n a\r\nb \n',
      labels: [api, mobile],
    })

    expect(update).toEqual({
      title: 'Fix login',
      description: 'a\nb',
      labelIds: expect.any(Array),
    })
    expect([...update.labelIds].sort()).toEqual([api.id, mobile.id].sort())
  })
})
