import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LabelRow } from './LabelRow'

describe('LabelRow', () => {
  // tests.md: web-labels-ui C64
  it('shows the name and calls only the callback of the button used', async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn<() => void>()
    const onDelete = vi.fn<() => void>()
    render(
      <LabelRow
        name="bug"
        color="red"
        editLabel="Edit “bug”"
        deleteLabel="Delete “bug”"
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    )

    expect(screen.getByText('bug')).toBeInTheDocument()
    expect(screen.getAllByRole('button')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Edit “bug”' }))
    expect(onEdit).toHaveBeenCalledOnce()
    expect(onDelete).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Delete “bug”' }))
    expect(onDelete).toHaveBeenCalledOnce()
    expect(onEdit).toHaveBeenCalledOnce()
  })
})
