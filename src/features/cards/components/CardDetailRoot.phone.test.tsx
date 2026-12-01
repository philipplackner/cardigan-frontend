import { act, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  expectClosedWith,
  expectStillOpen,
  renderCardDetail,
  settle,
  type CardDetailRender,
} from '../testing/renderCardDetail'

const discardDialog = () =>
  screen.queryByRole('dialog', { name: 'Discard changes?' })

// AppLayout may hide the content area from the accessibility tree on phone, so find it by text.
const boardContent = () => screen.getByText('Board content')

async function pointerDownOutside(view: CardDetailRender) {
  await view.user.pointer({ keys: '[MouseLeft]', target: boardContent() })
  await settle()
}

describe('CardDetailRoot outside clicks by layout', () => {
  // tests.md: web-card-detail-ui C49
  it('does not close on an outside pointer down on phone without changes', async () => {
    const view = renderCardDetail({ isPhone: true })
    await view.loaded()

    await pointerDownOutside(view)

    expect(view.onClose).not.toHaveBeenCalled()
  })

  // tests.md: web-card-detail-ui C49
  it('neither asks nor closes on an outside pointer down on phone with changes', async () => {
    const view = renderCardDetail({ isPhone: true })
    await view.loaded()
    await view.user.clear(view.titleField())
    await view.user.type(view.titleField(), 'Fix login')

    await pointerDownOutside(view)

    expect(discardDialog()).toBeNull()
    expectStillOpen(view)
    expect(view.titleField()).toHaveValue('Fix login')
  })

  // tests.md: web-card-detail-ui C49
  it('closes on an outside pointer down after switching from phone to wide', async () => {
    const view = renderCardDetail({ isPhone: true })
    await view.loaded()

    act(() => view.media.setPhone(false))
    await pointerDownOutside(view)

    expectClosedWith(view, 'onClose')
  })

  // tests.md: web-card-detail-ui C49
  it('stops closing on an outside pointer down after switching from wide to phone', async () => {
    const view = renderCardDetail({ isPhone: false })
    await view.loaded()

    act(() => view.media.setPhone(true))
    await pointerDownOutside(view)

    expect(view.onClose).not.toHaveBeenCalled()
  })
})
