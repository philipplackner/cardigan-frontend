import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LabelDot } from './LabelDot'

describe('LabelDot', () => {
  it('renders a dot hidden from assistive technology', () => {
    const { container } = render(<LabelDot color="blue" />)

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })

  // tests.md: web-labels-ui C64
  it('exposes its color and stays hidden from assistive technology', () => {
    const { container } = render(<LabelDot color="teal" />)

    expect(container.firstElementChild).toHaveAttribute('data-color', 'teal')
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
  })
})
