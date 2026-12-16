import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DropIndicator } from './DropIndicator'

describe('DropIndicator', () => {
  // tests.md: web-card-dnd-and-filter C43
  it('passes its props to the element', () => {
    render(<DropIndicator data-testid="drop-indicator" />)

    expect(screen.getByTestId('drop-indicator')).toBeInTheDocument()
  })
})
