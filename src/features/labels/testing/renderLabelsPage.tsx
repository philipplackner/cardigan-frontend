import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, vi } from 'vitest'
import { LabelsPageRoot } from '../components/LabelsPageRoot'
import type { Label, LabelsDataAccess } from '../types'
import {
  createInMemoryLabelsDataAccess,
  type InMemoryLabelsDataAccess,
} from './createInMemoryLabelsDataAccess'
import { LabelsTestProviders } from './LabelsTestProviders'
import {
  chipNames,
  createFieldCallbacks,
  LabelsFieldHost,
  optionNames,
  picker,
  queryPicker,
  setLayoutForTest,
  type Layout,
} from './renderLabelsField'
import { sampleLabels } from './sampleLabels'

type RenderLabelsPageOptions = {
  /** The labels the fake stores. */
  stored?: readonly Label[]
  /** Prepare the fake before the first render, for example to hold or fail the first load. */
  prepare?: (fake: InMemoryLabelsDataAccess) => void
  /** What the provider gets instead of the fake, for example a wrapper that changes one method. */
  wrap?: (fake: InMemoryLabelsDataAccess) => LabelsDataAccess
  /** Also renders a Labels field host over the same providers, so both share one cache. */
  field?: { labels?: readonly Label[]; layout?: Layout }
}

const main = () => within(screen.getByRole('main'))

/**
 * The label names of the rows on the page, in DOM order, read from their Edit buttons.
 * Also works while a modal dialog is open, which hides the page from the accessibility tree.
 */
export function rowNames(): string[] {
  return within(screen.getByRole('main', { hidden: true }))
    .queryAllByRole('button', { name: /^Edit “.*”$/, hidden: true })
    .map(
      (button) =>
        /^Edit “(.*)”$/.exec(
          button.getAttribute('aria-label') ?? button.textContent ?? '',
        )?.[1] ?? '',
    )
}

/** The first "New label" button on the page: the wide header's. */
export const headerNewLabel = () =>
  main().getAllByRole('button', { name: 'New label' })[0]!

/** The "New label" button of the empty state, the one after "No labels yet". */
export function emptyStateNewLabel(): HTMLElement {
  const title = main().getByText('No labels yet')
  const button = main()
    .getAllByRole('button', { name: 'New label' })
    .find(
      (candidate) =>
        title.compareDocumentPosition(candidate) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    )
  if (!button) throw new Error('The empty state has no "New label" button')
  return button
}

/** The Name field of the open New label or Edit label dialog. */
export const nameField = () => screen.getByRole('textbox', { name: 'Name' })

/** Renders `LabelsPageRoot` over the in-memory data access, with a spy `onBack`. */
export function renderLabelsPage({
  stored = sampleLabels,
  prepare,
  wrap,
  field,
}: RenderLabelsPageOptions = {}) {
  const media = field ? setLayoutForTest(field.layout ?? 'wide') : null
  const fake = createInMemoryLabelsDataAccess(stored)
  prepare?.(fake)
  const onBack = vi.fn<() => void>()
  const fieldCallbacks = createFieldCallbacks()
  const user = userEvent.setup()
  render(
    <LabelsTestProviders dataAccess={wrap ? wrap(fake) : fake}>
      <LabelsPageRoot onBack={onBack} />
      {field && (
        <LabelsFieldHost
          initialLabels={field.labels ?? []}
          disabled={false}
          {...fieldCallbacks}
        />
      )}
    </LabelsTestProviders>,
  )
  return {
    user,
    fake,
    media,
    onBack,
    ...fieldCallbacks,
    /** Everything but the phone app bar and the portalled dialogs. */
    main,
    /** The phone app bar. */
    appBar: () => within(screen.getByTestId('app-bar')),
    dialog: (name: string) => screen.getByRole('dialog', { name }),
    queryDialog: (name: string) => screen.queryByRole('dialog', { name }),
    rowNames,
    chipNames: () => chipNames(screen.getByRole('main')),
    picker,
    queryPicker,
    optionNames,
    headerNewLabel,
    emptyStateNewLabel,
    nameField,
    /** Opens New label from the wide header and returns the dialog. */
    openNew: async () => {
      await user.click(headerNewLabel())
      return screen.getByRole('dialog', { name: 'New label' })
    },
    /** Opens Edit label from the row of `name` and returns the dialog. */
    openEdit: async (name: string) => {
      await user.click(main().getByRole('button', { name: `Edit “${name}”` }))
      return screen.getByRole('dialog', { name: 'Edit label' })
    },
    /** Opens Delete label from the row of `name` and returns the dialog. */
    openDelete: async (name: string) => {
      await user.click(main().getByRole('button', { name: `Delete “${name}”` }))
      return screen.getByRole('dialog', { name: `Delete label “${name}”?` })
    },
    /** Waits until the first load ended: rows, the empty state or the load error. */
    loaded: () =>
      waitFor(() => {
        expect(fake.calls('listLabels')).toBeGreaterThan(0)
        expect(
          screen.getByRole('main').querySelector('[aria-busy="true"]'),
        ).toBeNull()
      }),
  }
}
