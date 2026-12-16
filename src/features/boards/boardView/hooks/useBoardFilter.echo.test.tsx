import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { installMatchMediaStub } from '@/core/testing/matchMediaStub'
import { labelListWith } from '../testing/renderBoardView'
import { sampleLabelId } from '../testing/sampleBoardContent'
import type { BoardFilter } from '../types'
import { useBoardFilter, type BoardFilterAction } from './useBoardFilter'

const API = sampleLabelId('api')
const BUG = sampleLabelId('bug')

// Renders the hook in a host that doesn't hand reported filters back by itself
function setup(initial: Partial<BoardFilter> = {}, isPhone = false) {
  const media = installMatchMediaStub(isPhone)
  onTestFinished(() => media.restore())
  const labelList = labelListWith()
  const onFilterChange = vi.fn<(filter: BoardFilter) => void>()
  const { result, rerender } = renderHook(
    (filter: BoardFilter) =>
      useBoardFilter({ filter, onFilterChange, labelList }),
    { initialProps: { text: '', labelIds: [], ...initial } },
  )
  const send = (action: BoardFilterAction) =>
    act(() => result.current.onAction(action))
  return {
    send,
    type: (...texts: string[]) =>
      texts.forEach((text) => send({ type: 'searchChange', text })),
    toggle: (labelId: string) => send({ type: 'labelToggle', labelId }),
    // The host gives the board view this filter
    give: (text: string, ...labelIds: string[]) => rerender({ text, labelIds }),
    text: () => result.current.filter.text,
    labelIds: () => result.current.filter.labelIds,
    isOpen: () => result.current.isSearchOpen,
    reports: () => onFilterChange.mock.calls.map(([reported]) => reported),
  }
}

describe('a reported filter that the host hands back', () => {
  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: every echo in order
  it('never changes the text when the newest one equals an older one', () => {
    const { type, give, text, reports } = setup()
    type('t', 'to', 't')

    for (const late of ['t', 'to', 't']) {
      give(late)
      expect(text()).toBe('t')
    }
    expect(reports().map((reported) => reported.text)).toEqual(['t', 'to', 't'])
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: labels
  it('never changes the labels when the newest choice equals an older one', () => {
    const { toggle, give, labelIds } = setup()
    toggle(API)
    toggle(API)
    toggle(API)

    for (const late of [[API], [], [API]]) {
      give('', ...late)
      expect(labelIds()).toEqual([API])
    }
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: typing on between echoes
  it('is ignored while the user types on between two of them', () => {
    const { type, give, text } = setup()
    type('t', 'to')
    give('t')
    type('t', 'tx')

    for (const late of ['to', 't', 'tx']) {
      give(late)
      expect(text()).toBe('tx')
    }
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: an echo counts once
  it('counts as an echo only as often as it was reported', () => {
    const { type, give, text } = setup()
    type('t', 'to', 't')
    give('t')
    give('to')
    give('t')

    give('to')

    expect(text()).toBe('to')
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: older values are removed
  it('ends the wait for all older ones that the host skipped', () => {
    const { type, give, text } = setup()
    type('t', 'to', 'tok')
    give('to')
    expect(text()).toBe('tok')

    give('t')

    expect(text()).toBe('t')
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: only the newest comes back
  it('is an echo of the oldest equal one when the host skips to the newest', () => {
    const { type, give, text } = setup()
    type('t', 'to', 't')
    give('t')
    expect(text()).toBe('t')

    // Still waited for, so it is taken for an echo once
    give('to')
    expect(text()).toBe('t')

    give('t')
    give('to')
    expect(text()).toBe('to')
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: the search field
  it('leaves a closed search field on a phone closed', () => {
    const { send, type, give, text, isOpen } = setup({}, true)
    send({ type: 'searchToggle' })
    type('t')
    send({ type: 'searchToggle' })

    for (const late of ['t', '']) {
      give(late)
      expect(text()).toBe('')
      expect(isOpen()).toBe(false)
    }
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: a dropped label
  it('is ignored also when it was reported because a label is gone', () => {
    const { type, give, text, reports } = setup({ labelIds: [API, 'gone'] })
    expect(reports()).toEqual([{ text: '', labelIds: [API] }])
    type('t')

    give('', API)

    expect(text()).toBe('t')
  })
})

describe('a repeated filter of the host', () => {
  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: a repeated echo
  it('doesn’t count as the echo of a newer equal text', () => {
    const { type, give, text } = setup()
    type('t', 'to', 't')

    for (const late of ['t', 't', 'to', 't']) {
      give(late)
      expect(text()).toBe('t')
    }
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: the first value repeated
  it('doesn’t count as an echo when the user went back to the first text', () => {
    const { type, give, text } = setup()
    type('t', '')

    for (const late of ['', 't', '']) {
      give(late)
      expect(text()).toBe('')
    }
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: labels repeated in another order
  it('changes nothing with its labels in another order', () => {
    const { type, give, text, labelIds, reports } = setup({
      labelIds: [API, BUG],
    })
    type('t')

    give('', BUG, API)

    expect(text()).toBe('t')
    expect(labelIds()).toEqual([API, BUG])
    expect(reports()).toHaveLength(1)
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: a replacing value repeated
  it('changes nothing after it replaced the filter and the user typed on', () => {
    const { type, give, text } = setup()
    give('vps')
    type('vp')

    give('vps')

    expect(text()).toBe('vp')
  })
})

describe('a filter of the host that was never reported', () => {
  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: a new value empties the list
  it('replaces the filter without a report and ends the wait for all echoes', () => {
    const { type, give, text, reports } = setup()
    type('t', 'to')

    give('vps')
    expect(text()).toBe('vps')
    expect(reports()).toHaveLength(2)

    give('t')
    expect(text()).toBe('t')
  })

  // tests.md: web-card-dnd-and-filter 12.2 The newest text equals an older one: same text, other labels
  it('replaces the filter when only its labels differ from a reported one', () => {
    const { type, give, text, labelIds } = setup()
    type('t', 'to')

    give('t', API)

    expect(text()).toBe('t')
    expect(labelIds()).toEqual([API])
  })
})
