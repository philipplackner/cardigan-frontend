import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LabelChip } from './LabelChip'

describe('LabelChip', () => {
  // tests.md: web-labels-ui C64
  it('shows the name, exposes the color and has no remove button without remove props', () => {
    const { container } = render(<LabelChip name="api" color="blue" />)

    expect(screen.getByText('api')).toBeInTheDocument()
    const colored = container.querySelectorAll('[data-color]')
    expect(colored.length).toBeGreaterThan(0)
    for (const element of colored) {
      expect(element).toHaveAttribute('data-color', 'blue')
    }
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
