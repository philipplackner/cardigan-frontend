import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import { labelsKeys, labelsQueryOptions } from '../api/labelsQueries'
import { createInMemoryLabelsDataAccess } from '../testing/createInMemoryLabelsDataAccess'
import { LabelsTestProviders } from '../testing/LabelsTestProviders'
import { sampleLabels } from '../testing/sampleLabels'
import type { Label } from '../types'
import { useLabelList } from './useLabelList'

function setup(stored: readonly Label[] = sampleLabels) {
  const queryClient = createTestQueryClient()
  const fake = createInMemoryLabelsDataAccess(stored)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <LabelsTestProviders dataAccess={fake} queryClient={queryClient}>
      {children}
    </LabelsTestProviders>
  )
  const mount = () => renderHook(() => useLabelList(), { wrapper })
  return { queryClient, fake, mount }
}

type Mounted = ReturnType<ReturnType<typeof setup>['mount']>

const names = ({ result }: Mounted) =>
  result.current.labels.map((label) => label.name)

const SAMPLE_NAMES = sampleLabels.map((label) => label.name)

const expectState = (
  hook: Mounted,
  status: 'loading' | 'error' | 'ready',
  isConfirmed: boolean,
) =>
  waitFor(() =>
    expect(hook.result.current).toMatchObject({ status, isConfirmed }),
  )

describe('status of the label list', () => {
  // tests.md: web-card-dnd-and-filter C40
  it('is loading until the first load has ended', async () => {
    const { fake, mount } = setup()
    const release = fake.holdNext('listLabels')
    const hook = mount()

    await expectState(hook, 'loading', false)
    expect(names(hook)).toEqual([])

    await act(async () => release())

    await expectState(hook, 'ready', true)
    expect(names(hook)).toEqual(SAMPLE_NAMES)
  })

  // tests.md: web-card-dnd-and-filter C40
  it('is an error after a failed first load, until a reload succeeds', async () => {
    const { fake, mount } = setup()
    fake.failNext('listLabels', { kind: 'other' })
    const hook = mount()
    await expectState(hook, 'error', false)
    expect(names(hook)).toEqual([])
    const release = fake.holdNext('listLabels')

    act(() => hook.result.current.onReload())

    await expectState(hook, 'loading', false)
    await act(async () => release())
    await expectState(hook, 'ready', true)
    expect(names(hook)).toEqual(SAMPLE_NAMES)
  })

  // tests.md: web-card-dnd-and-filter C40
  it('keeps the earlier labels during a reload and after a failed one', async () => {
    const { fake, mount } = setup()
    const hook = mount()
    await expectState(hook, 'ready', true)
    const release = fake.holdNext('listLabels')

    act(() => hook.result.current.onReload())

    await expectState(hook, 'ready', false)
    expect(names(hook)).toEqual(SAMPLE_NAMES)

    fake.failNext('listLabels', { kind: 'other' })
    await act(async () => release())
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)))
    expect(hook.result.current).toMatchObject({
      status: 'ready',
      isConfirmed: false,
    })
    expect(names(hook)).toEqual(SAMPLE_NAMES)

    act(() => hook.result.current.onReload())

    await expectState(hook, 'ready', true)
    expect(names(hook)).toEqual(SAMPLE_NAMES)
  })

  // tests.md: web-card-dnd-and-filter C40
  it('is ready without labels when the user has none', async () => {
    const { mount } = setup([])
    const hook = mount()

    await expectState(hook, 'ready', true)
    expect(names(hook)).toEqual([])
  })
})

describe('cache of the label list', () => {
  // tests.md: web-card-dnd-and-filter C41
  it('shares the entry of the Labels page and loads on every mount', async () => {
    const { queryClient, fake, mount } = setup(
      sampleLabels.filter((label) => label.name !== 'infra'),
    )
    const earlier = SAMPLE_NAMES.filter((name) => name !== 'infra')
    await queryClient.fetchQuery(labelsQueryOptions(fake))
    await fake.createLabel({ name: 'infra', color: 'amber' })
    const callsBefore = fake.calls('listLabels')
    const release = fake.holdNext('listLabels')

    const first = mount()

    expect(first.result.current).toMatchObject({
      status: 'ready',
      isConfirmed: false,
    })
    expect(names(first)).toEqual(earlier)
    expect(fake.calls('listLabels')).toBe(callsBefore + 1)

    await act(async () => release())

    await expectState(first, 'ready', true)
    expect(names(first)).toEqual(SAMPLE_NAMES)

    act(() => {
      queryClient.setQueryData<Label[]>(labelsKeys.all, (labels) =>
        labels?.map((label) =>
          label.name === 'web' ? { ...label, name: 'website' } : label,
        ),
      )
    })

    await waitFor(() => expect(names(first)).toContain('website'))
    expect(fake.calls('listLabels')).toBe(callsBefore + 1)

    act(() => first.result.current.onReload())

    await waitFor(() => expect(names(first)).toEqual(SAMPLE_NAMES))
    expect(fake.calls('listLabels')).toBe(callsBefore + 2)

    first.unmount()
    const second = mount()

    await expectState(second, 'ready', true)
    expect(fake.calls('listLabels')).toBe(callsBefore + 3)
  })
})
