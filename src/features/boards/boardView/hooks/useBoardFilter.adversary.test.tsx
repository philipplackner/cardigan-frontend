import { act, renderHook } from '@testing-library/react'
import { expect, it, onTestFinished, vi } from 'vitest'
import { installMatchMediaStub } from '@/core/testing/matchMediaStub'
import { labelListWith } from '../testing/renderBoardView'
import type { BoardFilter } from '../types'
import { useBoardFilter } from './useBoardFilter'

// adversary: web-card-dnd-and-filter specs/web-board-filter > Filter lifetime; design.md > 5
it('keeps what the user typed when the host renders again before it hands a change back', () => {
  const media = installMatchMediaStub(false)
  onTestFinished(() => media.restore())
  const labelList = labelListWith()
  const onFilterChange = vi.fn()
  const { result, rerender } = renderHook(
    (filter: BoardFilter) =>
      useBoardFilter({ filter, onFilterChange, labelList }),
    { initialProps: { text: '', labelIds: [] } },
  )
  act(() => result.current.onAction({ type: 'searchChange', text: 'tok' }))

  rerender({ text: '', labelIds: [] })

  expect(result.current.filter.text).toBe('tok')
  expect(onFilterChange).toHaveBeenCalledTimes(1)
})
