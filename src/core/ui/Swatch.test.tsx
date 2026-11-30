import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LabelColor } from './labelColors'
import { Swatch, SwatchGroup } from './Swatch'

describe('SwatchGroup and Swatch', () => {
  // tests.md: web-labels-ui C61
  it('form a radio group named by color that reports palette names', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn<(color: LabelColor) => void>()
    render(
      <SwatchGroup
        aria-label="Color"
        value="violet"
        onValueChange={onValueChange}
      >
        <Swatch color="red" label="Red" />
        <Swatch color="violet" label="Violet" />
        <Swatch color="slate" label="Slate" />
      </SwatchGroup>,
    )

    const group = screen.getByRole('radiogroup', { name: 'Color' })
    expect(group).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(screen.getByRole('radio', { name: 'Red' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Violet' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Slate' })).not.toBeChecked()

    screen.getByRole('radio', { name: 'Violet' }).focus()
    // Radix checks the swatch when it gets focus while the arrow key is still down.
    await user.keyboard('{ArrowRight>}')
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith('slate'))
    await user.keyboard('{/ArrowRight}')

    await user.click(screen.getByRole('radio', { name: 'Red' }))
    expect(onValueChange).toHaveBeenLastCalledWith('red')
  })
})
