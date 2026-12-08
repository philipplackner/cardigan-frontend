import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { onTestFinished, vi } from 'vitest'
import { LabelsField } from '../components/LabelsField'
import type { Label, LabelsDataAccess } from '../types'
import {
  createInMemoryLabelsDataAccess,
  type InMemoryLabelsDataAccess,
} from './createInMemoryLabelsDataAccess'
import { LabelsTestProviders } from './LabelsTestProviders'
import {
  installMatchMediaStub,
  type MatchMediaStub,
} from '@/core/testing/matchMediaStub'
import { sampleLabels } from './sampleLabels'

export type Layout = 'phone' | 'wide'

/** Installs the `matchMedia` stub for this test and removes it when the test ends. */
export function setLayoutForTest(layout: Layout): MatchMediaStub {
  const media = installMatchMediaStub(layout === 'phone')
  onTestFinished(() => media.restore())
  return media
}

type LabelsFieldHostProps = {
  initialLabels: readonly Label[]
  disabled: boolean
  onChange: (labels: Label[]) => void
  onManageLabels: () => void
}

/** Holds the selection in state like card detail's draft, and reports every change. */
export function LabelsFieldHost({
  initialLabels,
  disabled,
  onChange,
  onManageLabels,
}: LabelsFieldHostProps) {
  const [labels, setLabels] = useState<readonly Label[]>(initialLabels)
  return (
    <LabelsField
      labels={labels}
      disabled={disabled}
      onChange={(next) => {
        onChange(next)
        setLabels(next)
      }}
      onManageLabels={onManageLabels}
    />
  )
}

export function createFieldCallbacks() {
  return {
    onChange: vi.fn<(labels: Label[]) => void>(),
    onManageLabels: vi.fn<() => void>(),
  }
}

/** The accessible names of the elements labelled "Label …" (the chips), in DOM order. */
export function chipNames(container: HTMLElement = document.body): string[] {
  return within(container)
    .queryAllByLabelText(/^Label /)
    .map((element) => {
      const label = element.getAttribute('aria-label')
      if (label) return label
      return (element.getAttribute('aria-labelledby') ?? '')
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim()
    })
}

/** The picker: the popover on wide layouts, the sheet on phone. Both are dialogs named "Labels". */
export const picker = () => screen.getByRole('dialog', { name: 'Labels' })
export const queryPicker = () =>
  screen.queryByRole('dialog', { name: 'Labels' })

/** The text of the picker's checkboxes, in DOM order. */
export const optionNames = () =>
  within(picker())
    .queryAllByRole('checkbox')
    .map((element) => element.textContent?.trim() ?? '')

type RenderLabelsFieldOptions = {
  /** The selected labels the host passes in. */
  labels?: readonly Label[]
  disabled?: boolean
  /** The labels the fake stores. */
  stored?: readonly Label[]
  layout?: Layout
  /** Prepare the fake before the first render, for example to hold or fail the first load. */
  prepare?: (fake: InMemoryLabelsDataAccess) => void
  /** What the provider gets instead of the fake, for example a wrapper that changes one method. */
  wrap?: (fake: InMemoryLabelsDataAccess) => LabelsDataAccess
}

/** Renders `LabelsField` in a host that keeps the selection in state, over the in-memory data access. */
export function renderLabelsField({
  labels = [],
  disabled = false,
  stored = sampleLabels,
  layout = 'wide',
  prepare,
  wrap,
}: RenderLabelsFieldOptions = {}) {
  const media = setLayoutForTest(layout)
  const fake = createInMemoryLabelsDataAccess(stored)
  prepare?.(fake)
  const callbacks = createFieldCallbacks()
  const user = userEvent.setup()
  render(
    <LabelsTestProviders dataAccess={wrap ? wrap(fake) : fake}>
      <LabelsFieldHost
        initialLabels={labels}
        disabled={disabled}
        {...callbacks}
      />
    </LabelsTestProviders>,
  )
  return {
    user,
    fake,
    media,
    ...callbacks,
    editLabels: () => screen.getByRole('button', { name: 'Edit labels' }),
    chipNames: () => chipNames(screen.getByRole('main')),
    picker,
    queryPicker,
    optionNames,
  }
}
