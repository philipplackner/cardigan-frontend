import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OptionListSkeleton } from './OptionListSkeleton'

describe('OptionListSkeleton', () => {
  // tests.md: web-card-dnd-and-filter C43
  it('adds placeholder rows without text or accessible elements', () => {
    render(
      <div role="dialog" aria-label="Labels">
        <OptionListSkeleton rows={3} />
      </div>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Labels' })
    expect(dialog).not.toBeEmptyDOMElement()
    expect(dialog).toHaveTextContent('')
    const leaves = [...dialog.querySelectorAll('*')].filter(
      (element) => element.childElementCount === 0,
    )
    for (const leaf of leaves) {
      expect(leaf.closest('[aria-hidden="true"]')).not.toBeNull()
    }
    for (const role of ['checkbox', 'listitem', 'status', 'img', 'button']) {
      expect(within(dialog).queryByRole(role)).toBeNull()
    }
  })
})
