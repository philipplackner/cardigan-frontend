import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Popover } from './Popover'

describe('Popover', () => {
  // tests.md: web-labels-ui C60
  it('opens from its trigger as a dialog named by label, and closes on Escape and an outside click', async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button">Elsewhere</button>
        <Popover trigger={<button type="button">Open</button>} label="Labels">
          <p>Content</p>
        </Popover>
      </>,
    )
    const trigger = screen.getByRole('button', { name: 'Open' })

    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Labels' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('dialog', { name: 'Labels' }),
    ).not.toBeInTheDocument()
    await waitFor(() => expect(trigger).toHaveFocus())

    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Labels' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(
      screen.queryByRole('dialog', { name: 'Labels' }),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui C60
  it('asks to close on an outside click when controlled', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn<(open: boolean) => void>()
    render(
      <>
        <button type="button">Elsewhere</button>
        <Popover
          trigger={<button type="button">Open</button>}
          open
          onOpenChange={onOpenChange}
          label="Labels"
        >
          <p>Content</p>
        </Popover>
      </>,
    )

    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))

    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
