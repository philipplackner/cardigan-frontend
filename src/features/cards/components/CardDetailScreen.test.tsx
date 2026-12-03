import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  initialCardDetailState,
  type CardDetailAction,
  type CardDetailState,
} from '../hooks/cardDetailReducer'
import { samplePlace } from '../testing/sampleCards'
import type { LabelsFieldSlotProps } from './CardDetailRoot'
import { CardDetailScreen } from './CardDetailScreen'

function renderScreen(state: CardDetailState) {
  const onAction = vi.fn<(action: CardDetailAction) => void>()
  const renderLabelsField = vi.fn<(props: LabelsFieldSlotProps) => ReactNode>(
    () => <p>Labels field</p>,
  )
  const user = userEvent.setup()
  render(
    <CardDetailScreen
      state={state}
      now={new Date('2026-11-30T11:00:00Z')}
      place={samplePlace}
      onAction={onAction}
      renderLabelsField={renderLabelsField}
    />,
  )
  return { user, onAction, renderLabelsField }
}

const buttonNames = () =>
  screen
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label') ?? button.textContent)

describe('CardDetailScreen', () => {
  // tests.md: web-card-detail-ui C30
  it('shows the loading status with only Cancel and close, and sends close on Cancel', async () => {
    const { user, onAction, renderLabelsField } = renderScreen(
      initialCardDetailState,
    )

    const status = screen.getByRole('status', { name: 'Loading card' })
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Delete card CRD-109' }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: 'Close card' })).toBeVisible()
    expect(buttonNames().sort()).toEqual(['Cancel', 'Close card'])
    expect(renderLabelsField).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onAction).toHaveBeenCalledWith({ type: 'close' })
  })

  // tests.md: web-card-detail-ui C31
  it('shows the load error with only Cancel, and sends retryLoad on Try again', async () => {
    const { user, onAction, renderLabelsField } = renderScreen({
      ...initialCardDetailState,
      load: { status: 'error' },
    })

    expect(
      screen.getByRole('heading', { name: 'Couldn’t load this card' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Check your connection and try again.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(buttonNames().sort()).toEqual(['Cancel', 'Close card', 'Try again'])
    expect(renderLabelsField).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction).toHaveBeenCalledWith({ type: 'retryLoad' })
  })
})
