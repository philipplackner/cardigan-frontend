import { describe, expect, it } from 'vitest'
import {
  CARDIGAN_BOARD_ID,
  cardiganColumns,
} from '../testing/sampleBoardContent'
import type { BoardCard, BoardDetail, BoardFilter, CardLabel } from '../types'
import {
  cardMatches,
  dropGoneLabelIds,
  filterColumns,
  isFilterActive,
  selectedLabels,
} from './filterBoard'

const label = (
  id: string,
  name: string,
  color: CardLabel['color'] = 'blue',
): CardLabel => ({ id, name, color })

const API = label('api', 'api')
const BUG = label('bug', 'Bug', 'red')
const WEB = label('web', 'web', 'teal')

const filter = (text: string, ...labelIds: string[]): BoardFilter => ({
  text,
  labelIds,
})

const sampleBoard = (): BoardDetail => ({
  id: CARDIGAN_BOARD_ID,
  name: 'Cardigan v1',
  key: 'CRD',
  columns: [...cardiganColumns],
})

describe('an inactive and an active filter', () => {
  // tests.md: web-card-dnd-and-filter C18
  it.each([
    ['an empty text', ''],
    ['spaces', '   '],
    ['an ideographic space', '　'],
  ])('counts %s as no filter and returns the same columns', (_, text) => {
    const board = sampleBoard()

    expect(isFilterActive(filter(text))).toBe(false)
    expect(filterColumns(board, filter(text))).toBe(board.columns)
  })

  // tests.md: web-card-dnd-and-filter C18
  it.each([
    ['a text', filter('a')],
    ['a label alone', filter('', 'api')],
  ])('counts %s as a filter', (_, active) => {
    expect(isFilterActive(active)).toBe(true)
  })
})

describe('cardMatches', () => {
  const card: BoardCard = {
    id: 'card',
    number: 118,
    title: 'Alpha',
    description: 'beta\nGamma',
    position: 0,
    labels: [API, BUG],
  }

  // tests.md: web-card-dnd-and-filter C19
  it.each([
    ['a word of the description', filter('gamma'), true],
    ['title and description without a space', filter('alphabeta'), false],
    ['title and description with a space', filter('alpha beta'), false],
    ['ID and title', filter('crd-118 alpha'), false],
    ['the number', filter('118'), true],
    ['the start of the ID', filter('crd-11'), true],
    ['a longer ID', filter('CRD-1180'), false],
    ['one of its labels', filter('', 'api'), true],
    ['a label it doesn’t have', filter('', 'docs'), false],
    ['one of two labels', filter('', 'docs', 'bug'), true],
    ['the text but not the label', filter('alpha', 'docs'), false],
    ['the label but not the text', filter('zzz', 'api'), false],
    ['the text and the label', filter('alpha', 'api'), true],
  ])('decides for %s', (_, active, matches) => {
    expect(cardMatches(card, 'CRD', active)).toBe(matches)
  })

  // tests.md: web-card-dnd-and-filter C19
  it('never matches a label for a card without labels', () => {
    expect(
      cardMatches({ ...card, labels: [] }, 'CRD', filter('', 'api', 'bug')),
    ).toBe(false)
  })
})

describe('dropGoneLabelIds', () => {
  const selected = filter('token', 'web', 'bug', 'api', 'gone')

  // tests.md: web-card-dnd-and-filter C20
  it('returns the same object when every ID is known', () => {
    const known = [API, BUG, WEB, label('gone', 'now known')]

    expect(dropGoneLabelIds(selected, known)).toBe(selected)
  })

  // tests.md: web-card-dnd-and-filter C20
  it.each([
    ['some', [API, WEB], ['web', 'api']],
    ['none', [], []],
  ])(
    'keeps the text and only the known IDs when the list has %s',
    (_, labels, labelIds) => {
      expect(dropGoneLabelIds(selected, labels)).toEqual({
        text: 'token',
        labelIds,
      })
    },
  )
})

describe('selectedLabels', () => {
  const selected = filter('', 'web', 'bug', 'api', 'gone')
  const boardWith = (labels: CardLabel[]): BoardDetail => ({
    id: 'board',
    name: 'Board',
    key: 'CRD',
    columns: [
      {
        id: 'one',
        name: 'To do',
        position: 0,
        cards: [
          {
            id: 'card',
            number: 1,
            title: 'Card',
            description: '',
            position: 0,
            labels,
          },
        ],
      },
    ],
  })

  // tests.md: web-card-dnd-and-filter C20
  it('sorts the selected labels by name and leaves out unknown IDs', () => {
    const labels = selectedLabels(selected, [WEB, BUG, API], boardWith([]))

    expect(labels).toEqual([API, BUG, WEB])
  })

  // tests.md: web-card-dnd-and-filter C20
  it('takes a label from a card while the label list is empty', () => {
    expect(selectedLabels(selected, [], boardWith([WEB]))).toEqual([WEB])
  })

  // tests.md: web-card-dnd-and-filter C20
  it('uses the new name of a renamed label', () => {
    const renamed = label('web', 'A web', 'pink')

    expect(
      selectedLabels(selected, [API, BUG, renamed], boardWith([])),
    ).toEqual([renamed, API, BUG])
  })
})
