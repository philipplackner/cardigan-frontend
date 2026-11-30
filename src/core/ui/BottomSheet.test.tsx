import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BottomSheet } from './BottomSheet'

function renderSheet(open = true) {
  const onOpenChange = vi.fn<(open: boolean) => void>()
  const ui = (isOpen: boolean) => (
    <BottomSheet open={isOpen} onOpenChange={onOpenChange} title="Labels">
      <button type="button">Inside</button>
    </BottomSheet>
  )
  const result = render(ui(open))
  return {
    user: userEvent.setup(),
    onOpenChange,
    rerenderOpen: () => result.rerender(ui(true)),
  }
}

describe('BottomSheet', () => {
  // tests.md: web-labels-ui C59
  it('is a dialog named by its title', () => {
    renderSheet()

    expect(screen.getByRole('dialog', { name: 'Labels' })).toBeInTheDocument()
  })

  // tests.md: web-labels-ui C59
  it('renders no dialog while closed', () => {
    renderSheet(false)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui C59
  it('asks to close on Escape and on a scrim click, but not on a click inside', async () => {
    const { user, onOpenChange, rerenderOpen } = renderSheet()

    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenLastCalledWith(false)
    expect(onOpenChange).toHaveBeenCalledTimes(1)

    rerenderOpen()
    const content = screen.getByRole('dialog', { name: 'Labels' })
    const scrim = content.previousElementSibling
    expect(scrim).not.toBeNull()
    await user.pointer({ keys: '[MouseLeft]', target: scrim! })
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    expect(onOpenChange).toHaveBeenLastCalledWith(false)

    rerenderOpen()
    await user.click(screen.getByRole('button', { name: 'Inside' }))
    expect(onOpenChange).toHaveBeenCalledTimes(2)
  })
})
