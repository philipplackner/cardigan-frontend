import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { installMatchMediaStub } from '@/core/testing/matchMediaStub'
import { labelListWith } from '../testing/renderBoardView'
import { sampleCardLabels, sampleLabelId } from '../testing/sampleBoardContent'
import type { BoardFilter, BoardLabelList } from '../types'
import { useBoardFilter, type BoardFilterAction } from './useBoardFilter'

const API = sampleLabelId('api')
const BUG = sampleLabelId('bug')

type Options = {
  filter?: Partial<BoardFilter>
  labelList?: BoardLabelList
  isPhone?: boolean
}

// Renders the hook in a host that doesn't hand reported filters back by itself
function setup({
  filter = {},
  labelList = labelListWith(),
  isPhone = false,
}: Options = {}) {
  const media = installMatchMediaStub(isPhone)
  onTestFinished(() => media.restore())
  const onFilterChange = vi.fn<(filter: BoardFilter) => void>()
  let host = { filter: { text: '', labelIds: [], ...filter }, labelList }
  const { result, rerender } = renderHook(
    (props: typeof host) => useBoardFilter({ ...props, onFilterChange }),
    { initialProps: host },
  )
  const update = (change: Partial<typeof host>) => {
    host = { ...host, ...change }
    rerender(host)
  }
  return {
    onFilterChange,
    send: (action: BoardFilterAction) =>
      act(() => result.current.onAction(action)),
    type: (...texts: string[]) => {
      for (const text of texts) {
        act(() => result.current.onAction({ type: 'searchChange', text }))
      }
    },
    // The host gives the board view this filter
    give: (text: string, ...labelIds: string[]) =>
      update({ filter: { text, labelIds } }),
    giveLabels: (next: BoardLabelList) => update({ labelList: next }),
    rerender: () => update({}),
    setPhone: (isPhoneNow: boolean) => act(() => media.setPhone(isPhoneNow)),
    text: () => result.current.filter.text,
    labelIds: () => result.current.filter.labelIds,
    isOpen: () => result.current.isSearchOpen,
    reports: () => onFilterChange.mock.calls.map(([reported]) => reported),
  }
}

describe('the filter of the host', () => {
  // tests.md: web-card-dnd-and-filter C29
  it('is ignored while it is only a late echo of what the user typed', () => {
    const { type, give, text } = setup()
    type('t', 'to', 'tok')

    give('t')
    expect(text()).toBe('tok')

    give('to')
    give('tok')
    expect(text()).toBe('tok')

    give('vps')
    expect(text()).toBe('vps')
  })

  // tests.md: web-card-dnd-and-filter C29
  it('wins with an earlier reported text once the host has caught up', () => {
    const { type, give, text } = setup()
    type('t', 'to', 'tok')
    give('tok')

    give('t')

    expect(text()).toBe('t')
  })

  // tests.md: web-card-dnd-and-filter C29
  it('wins with a text that was never reported, before an echo', () => {
    const { type, give, text } = setup()
    type('a')

    give('xyz')

    expect(text()).toBe('xyz')
  })

  // tests.md: web-card-dnd-and-filter C29
  it('changes and reports nothing for a new object with equal values', () => {
    const { give, text, labelIds, reports } = setup({
      filter: { text: 'tok', labelIds: [API] },
    })

    give('tok', API)

    expect(text()).toBe('tok')
    expect(labelIds()).toEqual([API])
    expect(reports()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter C29
  it('is a late echo also with its labels in another order', () => {
    const { send, type, give, text, labelIds } = setup()
    send({ type: 'labelToggle', labelId: API })
    send({ type: 'labelToggle', labelId: BUG })
    type('t')

    give('', BUG, API)

    expect(text()).toBe('t')
    expect(new Set(labelIds())).toEqual(new Set([API, BUG]))
  })

  // tests.md: web-card-dnd-and-filter C29
  it('wins with a text that differs only by a space', () => {
    const { type, give, text } = setup()
    type('tok')
    give('tok')

    give('tok ')

    expect(text()).toBe('tok ')
  })
})

describe('opening and closing the search', () => {
  type Harness = ReturnType<typeof setup>
  const emptyings: [string, (hook: Harness) => void][] = [
    ['searchClear', (hook) => hook.send({ type: 'searchClear' })],
    ['filterClear', (hook) => hook.send({ type: 'filterClear' })],
    ['an emptied field', (hook) => hook.type('')],
    ['a filter of the host without a text', (hook) => hook.give('')],
  ]

  // tests.md: web-card-dnd-and-filter C30
  it.each([
    ['', false],
    ['   ', true],
    ['token', true],
  ])('starts with the text %j open: %s', (text, isOpen) => {
    const hook = setup({ filter: { text }, isPhone: true })

    expect(hook.isOpen()).toBe(isOpen)
  })

  // tests.md: web-card-dnd-and-filter C30
  it('opens on a phone with searchToggle, without a report', () => {
    const hook = setup({ isPhone: true })

    hook.send({ type: 'searchToggle' })

    expect(hook.isOpen()).toBe(true)
    expect(hook.reports()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter C30
  it.each(emptyings)('stays open on a phone after %s', (_, empty) => {
    const hook = setup({ filter: { text: 'token' }, isPhone: true })

    empty(hook)

    expect(hook.text()).toBe('')
    expect(hook.isOpen()).toBe(true)
  })

  // tests.md: web-card-dnd-and-filter C30
  it('closes on a phone with searchToggle and reports the empty text once', () => {
    const hook = setup({
      filter: { text: 'token', labelIds: [API] },
      isPhone: true,
    })

    hook.send({ type: 'searchToggle' })

    expect(hook.isOpen()).toBe(false)
    expect(hook.text()).toBe('')
    expect(hook.reports()).toEqual([{ text: '', labelIds: [API] }])
  })

  // tests.md: web-card-dnd-and-filter C30
  it('closes an empty field on a phone without a report', () => {
    const hook = setup({ isPhone: true })
    hook.send({ type: 'searchToggle' })

    hook.send({ type: 'searchToggle' })

    expect(hook.isOpen()).toBe(false)
    expect(hook.reports()).toEqual([])
  })

  // tests.md: web-card-dnd-and-filter C30
  it.each(emptyings)(
    'is closed on a phone after %s on a wide layout',
    (_, empty) => {
      const hook = setup({ filter: { text: 'token' } })

      empty(hook)
      hook.setPhone(true)

      expect(hook.text()).toBe('')
      expect(hook.isOpen()).toBe(false)
    },
  )

  // tests.md: web-card-dnd-and-filter C30
  it('is open on a phone with a text from a wide layout and stays open after searchClear', () => {
    const hook = setup()
    hook.type('token')

    hook.setPhone(true)
    expect(hook.isOpen()).toBe(true)

    hook.send({ type: 'searchClear' })
    expect(hook.isOpen()).toBe(true)
  })

  // tests.md: web-card-dnd-and-filter C30
  it.each([true, false])(
    'doesn’t change with labelsClear when it is open: %s',
    (isOpen) => {
      const hook = setup({ filter: { labelIds: [API] }, isPhone: true })
      if (isOpen) hook.send({ type: 'searchToggle' })

      hook.send({ type: 'labelsClear' })

      expect(hook.isOpen()).toBe(isOpen)
    },
  )
})

describe('the selected labels', () => {
  // tests.md: web-card-dnd-and-filter C31
  it('toggles and clears labels, keeps the text and reports each action once', () => {
    const { send, labelIds, text, reports } = setup({
      filter: { text: 'token' },
    })
    const actions: [BoardFilterAction, string[]][] = [
      [{ type: 'labelToggle', labelId: API }, [API]],
      [{ type: 'labelToggle', labelId: BUG }, [API, BUG]],
      [{ type: 'labelToggle', labelId: API }, [BUG]],
      [{ type: 'labelsClear' }, []],
    ]

    for (const [action, expected] of actions) {
      send(action)
      expect(labelIds()).toEqual(expected)
      expect(text()).toBe('token')
    }

    expect(reports()).toEqual(
      actions.map(([, expected]) => ({ text: 'token', labelIds: expected })),
    )
  })

  // tests.md: web-card-dnd-and-filter C32
  it('drops a gone label after a confirmed load only, and reports it once', () => {
    const hook = setup({
      filter: { text: 'token', labelIds: [API, 'gone'] },
      labelList: labelListWith({
        status: 'loading',
        labels: [],
        isConfirmed: false,
      }),
    })
    const expectUnchanged = () => {
      expect(hook.labelIds()).toEqual([API, 'gone'])
      expect(hook.reports()).toEqual([])
    }
    expectUnchanged()

    hook.giveLabels(
      labelListWith({ status: 'error', labels: [], isConfirmed: false }),
    )
    expectUnchanged()

    hook.giveLabels(labelListWith({ isConfirmed: false }))
    expectUnchanged()

    hook.giveLabels(labelListWith({ labels: sampleCardLabels }))
    hook.rerender()
    hook.rerender()

    expect(hook.text()).toBe('token')
    expect(hook.labelIds()).toEqual([API])
    expect(hook.reports()).toEqual([{ text: 'token', labelIds: [API] }])
  })
})
