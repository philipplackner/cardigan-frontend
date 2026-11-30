import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Label } from './Label'

describe('Label', () => {
  // tests.md: web-labels-ui C64
  it('shows the name and exposes the color', () => {
    const { container } = render(<Label name="mobile" color="violet" />)

    expect(screen.getByText('mobile')).toBeInTheDocument()
    const colored = container.querySelectorAll('[data-color]')
    expect(colored.length).toBeGreaterThan(0)
    for (const element of colored) {
      expect(element).toHaveAttribute('data-color', 'violet')
    }
  })
})
