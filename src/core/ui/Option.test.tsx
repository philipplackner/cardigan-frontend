import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LabelDot } from './LabelDot'
import { Option } from './Option'

describe('Option', () => {
  // tests.md: web-labels-ui C62
  it('is one checkbox named by its content', async () => {
    const user = userEvent.setup()
    const onCheckedChange =
      vi.fn<(checked: boolean | 'indeterminate') => void>()
    const ui = (checked: boolean) => (
      <Option checked={checked} onCheckedChange={onCheckedChange}>
        <LabelDot color="red" />
        bug
      </Option>
    )
    const { rerender } = render(ui(false))

    expect(screen.getAllByRole('checkbox')).toHaveLength(1)
    const option = screen.getByRole('checkbox', { name: 'bug' })
    expect(option).not.toBeChecked()

    await user.click(option)
    expect(onCheckedChange).toHaveBeenCalledTimes(1)
    expect(onCheckedChange).toHaveBeenLastCalledWith(true)

    option.focus()
    await user.keyboard(' ')
    expect(onCheckedChange).toHaveBeenCalledTimes(2)
    expect(onCheckedChange).toHaveBeenLastCalledWith(true)

    rerender(ui(true))
    expect(screen.getByRole('checkbox', { name: 'bug' })).toBeChecked()
  })
})
