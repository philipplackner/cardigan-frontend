import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { IconButton } from './IconButton'
import { CloseIcon } from './icons'

describe('IconButton', () => {
  it('is named by its label', () => {
    render(<IconButton icon={CloseIcon} label="Close panel" />)

    expect(
      screen.getByRole('button', { name: 'Close panel' }),
    ).toBeInTheDocument()
  })

  it('does not submit its form by default', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <IconButton icon={CloseIcon} label="Clear" />
      </form>,
    )

    await user.click(screen.getByRole('button', { name: 'Clear' }))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits its form when it is a submit button', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSubmit()
        }}
      >
        <IconButton icon={CloseIcon} label="Send" type="submit" />
      </form>,
    )

    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(onSubmit).toHaveBeenCalledOnce()
  })

  // tests.md: web-card-dnd-and-filter C42
  it('shows its badge without adding it to the name', () => {
    render(<IconButton icon={CloseIcon} label="Filter by label" badge={2} />)

    const button = screen.getByRole('button')
    expect(button).toHaveAccessibleName('Filter by label')
    expect(screen.getByText('2').closest('[aria-hidden="true"]')).not.toBeNull()
    expect(button).toContainElement(screen.getByText('2'))
  })

  // tests.md: web-card-dnd-and-filter C42
  it('shows no number without a badge', () => {
    render(<IconButton icon={CloseIcon} label="Filter by label" />)

    expect(
      screen.getByRole('button', { name: 'Filter by label' }),
    ).not.toHaveTextContent(/\d/)
  })
})
