import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Panel } from './Panel'

let layoutStyle: HTMLStyleElement | null = null

// jsdom ignores media queries, so plain rules stand in for the theme's variants at each width.
function applyLayout(layout: 'wide' | 'phone') {
  layoutStyle = document.createElement('style')
  layoutStyle.textContent =
    layout === 'wide'
      ? '.hidden { display: none; }'
      : '.hidden { display: none; } .phone\\:hidden { display: none; } .phone\\:block { display: block; }'
  document.head.append(layoutStyle)
}

afterEach(() => {
  layoutStyle?.remove()
  layoutStyle = null
})

const PHONE_CONTEXT = 'In progress · Cardigan v1'

function renderPanel(
  phoneContext?: string,
  closeProps: { isCloseDisabled?: boolean } = {},
) {
  const onClose = vi.fn<() => void>()
  render(
    <Panel
      cardId="CRD-109"
      context="in In progress"
      phoneContext={phoneContext}
      closeLabel="Close card"
      onClose={onClose}
      {...closeProps}
    >
      <p>Body content</p>
    </Panel>,
  )
  const section = screen.getByRole('region', { name: 'CRD-109' })
  return { section, onClose }
}

/** The text of the panel outside its header, that is the body and footer. */
function textBelowHeader(section: HTMLElement) {
  const copy = section.cloneNode(true) as HTMLElement
  copy.querySelector('header')?.remove()
  return copy.textContent
}

describe('Panel', () => {
  // tests.md: web-card-detail-ui C40
  it('renders without phoneContext and adds no body line', () => {
    const { section } = renderPanel()

    expect(screen.getByText('CRD-109')).toBeInTheDocument()
    expect(screen.getByText('in In progress')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Close card' }),
    ).toBeInTheDocument()
    expect(textBelowHeader(section)).toBe('Body content')
  })

  // tests.md: web-card-detail-ui C40
  it('puts phoneContext first in the body and keeps context in the header', () => {
    const { section } = renderPanel(PHONE_CONTEXT)

    expect(screen.getByText(PHONE_CONTEXT).closest('header')).toBeNull()
    expect(textBelowHeader(section)).toBe(`${PHONE_CONTEXT}Body content`)
    expect(screen.getByText('in In progress')).toBeInTheDocument()
  })

  // tests.md: web-card-detail-ui C40
  it('shows context and hides phoneContext on wide layouts', () => {
    applyLayout('wide')
    renderPanel(PHONE_CONTEXT)

    expect(screen.getByText('in In progress')).toBeVisible()
    expect(screen.getByText(PHONE_CONTEXT)).not.toBeVisible()
  })

  // tests.md: web-card-detail-ui C40
  it('shows phoneContext, the display ID and the close button and hides context on phones', () => {
    applyLayout('phone')
    renderPanel(PHONE_CONTEXT)

    expect(screen.getByText(PHONE_CONTEXT)).toBeVisible()
    expect(screen.getByText('in In progress')).not.toBeVisible()
    expect(screen.getByText('CRD-109')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Close card' })).toBeVisible()
  })

  // tests.md: web-card-detail-ui C50
  describe.each([
    ['no layout stylesheet', null],
    ['the wide layout', 'wide'],
    ['the phone layout', 'phone'],
  ] as const)('close button with %s', (_, layout) => {
    it.each([
      ['omitted', {}],
      ['false', { isCloseDisabled: false }],
    ])('calls onClose once when isCloseDisabled is %s', async (_, props) => {
      if (layout) applyLayout(layout)
      const { onClose } = renderPanel(undefined, props)
      const button = screen.getByRole('button', { name: 'Close card' })

      expect(button).toBeEnabled()
      await userEvent.setup().click(button)

      expect(onClose).toHaveBeenCalledTimes(1)
    })

    it('disables the button and does not call onClose when isCloseDisabled is true', async () => {
      if (layout) applyLayout(layout)
      const { onClose } = renderPanel(undefined, { isCloseDisabled: true })
      const button = screen.getByRole('button', { name: 'Close card' })

      expect(button).toBeDisabled()
      await userEvent.setup().click(button)

      expect(onClose).not.toHaveBeenCalled()
    })
  })

  // tests.md: web-card-detail-ui C51
  it('shows the display ID, context and close button on wide layouts without phoneContext', () => {
    applyLayout('wide')
    renderPanel()

    expect(screen.getByText('CRD-109')).toBeVisible()
    expect(screen.getByText('in In progress')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Close card' })).toBeVisible()
  })

  // tests.md: web-card-detail-ui C51
  it('shows the display ID and close button but no context on phones without phoneContext', () => {
    applyLayout('phone')
    const { section } = renderPanel()

    expect(screen.getByText('CRD-109')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Close card' })).toBeVisible()
    expect(screen.getByText('in In progress')).not.toBeVisible()
    expect(textBelowHeader(section)).toBe('Body content')
  })
})
