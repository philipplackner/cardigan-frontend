import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Checkbox } from './Checkbox'

describe('Checkbox', () => {
  // tests.md: web-labels-ui C63
  it.each([false, true])(
    'shows checked=%s and reports the inverse when clicked',
    async (checked) => {
      const user = userEvent.setup()
      const onCheckedChange =
        vi.fn<(checked: boolean | 'indeterminate') => void>()
      render(
        <Checkbox
          aria-label="Done"
          checked={checked}
          onCheckedChange={onCheckedChange}
        />,
      )
      const checkbox = screen.getByRole('checkbox', { name: 'Done' })

      if (checked) expect(checkbox).toBeChecked()
      else expect(checkbox).not.toBeChecked()
      expect(checkbox).toBeEnabled()
      await user.click(checkbox)

      expect(onCheckedChange).toHaveBeenCalledOnce()
      expect(onCheckedChange).toHaveBeenCalledWith(!checked)
    },
  )

  // tests.md: web-labels-ui C63
  it.each([false, true])(
    'is disabled with checked=%s and ignores clicks',
    async (checked) => {
      const user = userEvent.setup()
      const onCheckedChange =
        vi.fn<(checked: boolean | 'indeterminate') => void>()
      render(
        <Checkbox
          aria-label="Done"
          checked={checked}
          disabled
          onCheckedChange={onCheckedChange}
        />,
      )
      const checkbox = screen.getByRole('checkbox', { name: 'Done' })

      expect(checkbox).toBeDisabled()
      if (checked) expect(checkbox).toBeChecked()
      else expect(checkbox).not.toBeChecked()
      await user.click(checkbox)

      expect(onCheckedChange).not.toHaveBeenCalled()
    },
  )
})
