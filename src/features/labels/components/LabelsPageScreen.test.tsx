import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type {
  LabelsPageAction,
  LabelsPageState,
  LabelsPageStatus,
} from '../hooks/useLabelsPageViewModel'
import { createInMemoryLabelsDataAccess } from '../testing/createInMemoryLabelsDataAccess'
import { LabelsTestProviders } from '../testing/LabelsTestProviders'
import { emptyStateNewLabel } from '../testing/renderLabelsPage'
import { sampleLabels } from '../testing/sampleLabels'
import type { Label } from '../types'
import { LabelsPageScreen } from './LabelsPageScreen'

const COUNT = /\d[\d,]* labels?$/

function manyLabels(count: number): Label[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `id-${index}`,
    name: `label ${String(index).padStart(4, '0')}`,
    color: 'blue',
  }))
}

function renderScreen(status: LabelsPageStatus, labels: Label[] = []) {
  const state: LabelsPageState = { status, labels, dialog: { kind: 'none' } }
  const onAction = vi.fn<(action: LabelsPageAction) => void>()
  const onBack = vi.fn<() => void>()
  render(
    <LabelsTestProviders dataAccess={createInMemoryLabelsDataAccess()}>
      <LabelsPageScreen state={state} onAction={onAction} onBack={onBack} />
    </LabelsTestProviders>,
  )
  return {
    user: userEvent.setup(),
    onAction,
    main: () => within(screen.getByRole('main')),
  }
}

describe('LabelsPageScreen', () => {
  describe('label count', () => {
    // tests.md: web-labels-ui C31
    it.each<LabelsPageStatus>(['loading', 'empty', 'error'])(
      'is hidden while %s',
      (status) => {
        renderScreen(status)

        expect(screen.getAllByText(/Labels/).length).toBeGreaterThan(0)
        expect(screen.queryByText(COUNT)).not.toBeInTheDocument()
      },
    )

    // tests.md: web-labels-ui C31
    it.each([
      [999, '999 labels'],
      [1000, '1,000 labels'],
    ])('shows %i labels as %j', (count, text) => {
      const { main } = renderScreen('ready', manyLabels(count))

      expect(main().getAllByText(text).length).toBeGreaterThan(0)
    })
  })

  // tests.md: web-labels-ui C32
  it('opens New label from the empty state', async () => {
    const { user, onAction } = renderScreen('empty')

    await user.click(emptyStateNewLabel())

    expect(onAction).toHaveBeenCalledExactlyOnceWith({ type: 'openNew' })
  })

  // tests.md: web-labels-ui C33
  it.each<[LabelsPageStatus, Label[]]>([
    ['loading', []],
    ['error', []],
    ['empty', []],
    ['ready', [...sampleLabels]],
  ])('has no refresh control while %s', (status, labels) => {
    renderScreen(status, labels)

    expect(
      screen.queryByRole('button', { name: /refresh/i }),
    ).not.toBeInTheDocument()
  })
})
