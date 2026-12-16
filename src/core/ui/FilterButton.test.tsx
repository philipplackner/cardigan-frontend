import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { FilterButton } from './FilterButton'
import { CloseIcon } from './icons'

describe('FilterButton', () => {
  // tests.md: web-card-dnd-and-filter C42
  it('shows its count without adding it to the name', () => {
    render(<FilterButton icon={CloseIcon} label="Labels" count={2} />)

    const button = screen.getByRole('button')
    expect(button).toHaveAccessibleName('Labels')
    expect(screen.getByText('2').closest('[aria-hidden="true"]')).not.toBeNull()
    expect(button).toContainElement(screen.getByText('2'))
  })

  // tests.md: web-card-dnd-and-filter C42
  it('shows no number without a count', () => {
    render(<FilterButton icon={CloseIcon} label="Labels" />)

    const button = screen.getByRole('button', { name: 'Labels' })
    expect(button).not.toHaveTextContent(/\d/)
  })
})
