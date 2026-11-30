import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderLabelsField, type Layout } from '../testing/renderLabelsField'
import { sampleLabels } from '../testing/sampleLabels'
import type { Label } from '../types'

const api = sampleLabels.find((each) => each.name === 'api')!
const bug = sampleLabels.find((each) => each.name === 'bug')!
const old: Label = { id: 'gone-old', name: 'old', color: 'olive' }

async function openAndWait(field: ReturnType<typeof renderLabelsField>) {
  await field.user.click(field.editLabels())
  await waitFor(() =>
    expect(field.optionNames()).toHaveLength(field.fake.labels().length),
  )
  await waitFor(() =>
    expect(field.picker().querySelector('[aria-busy="true"]')).toBeNull(),
  )
}

describe('LabelsField', () => {
  // tests.md: web-labels-ui C50
  it('toggles by ID and never adds a label twice', async () => {
    const field = renderLabelsField({ labels: [{ ...bug }] })
    await openAndWait(field)
    const checkbox = (name: string) =>
      within(field.picker()).getByRole('checkbox', { name })
    expect(checkbox('bug')).toBeChecked()

    await field.user.click(checkbox('bug'))
    await field.user.click(checkbox('bug'))
    await field.user.click(checkbox('api'))

    expect(field.onChange).toHaveBeenCalledTimes(3)
    expect(field.onChange.mock.calls[0]?.[0]).toEqual([])
    expect(field.onChange.mock.calls[1]?.[0]).toEqual([bug])
    const last = field.onChange.mock.calls[2]?.[0] ?? []
    expect(last).toHaveLength(2)
    expect(last).toEqual(expect.arrayContaining([bug, api]))
  })

  // tests.md: web-labels-ui C51
  it.each<Layout>(['wide', 'phone'])(
    'closes on Escape without changing the selection (%s)',
    async (layout) => {
      const field = renderLabelsField({ layout })
      await openAndWait(field)

      await field.user.click(
        within(field.picker()).getByRole('checkbox', { name: 'bug' }),
      )
      await field.user.keyboard('{Escape}')

      await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
      expect(field.onChange).toHaveBeenCalledOnce()
      expect(field.chipNames()).toEqual(['Label bug'])
    },
  )

  // tests.md: web-labels-ui C52
  it('clears the search when the picker closes', async () => {
    const field = renderLabelsField()
    await openAndWait(field)

    await field.user.type(
      within(field.picker()).getByRole('textbox', { name: 'Find a label' }),
      'bug',
    )
    await field.user.keyboard('{Escape}')
    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    await openAndWait(field)

    expect(
      within(field.picker()).getByRole('textbox', { name: 'Find a label' }),
    ).toHaveValue('')
    expect(field.optionNames()).toHaveLength(7)
  })

  // tests.md: web-labels-ui C53
  it('does not report a change when a load drops nothing', async () => {
    const field = renderLabelsField({ labels: [api] })

    await openAndWait(field)
    await field.user.keyboard('{Escape}')
    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    await openAndWait(field)
    await waitFor(() => expect(field.fake.calls('listLabels')).toBe(2))

    expect(field.onChange).not.toHaveBeenCalled()
  })

  // tests.md: web-labels-ui C54
  it('drops every selected label when the load returns none', async () => {
    const field = renderLabelsField({ labels: [old], stored: [] })

    await field.user.click(field.editLabels())

    await waitFor(() => expect(field.onChange).toHaveBeenCalledWith([]))
    expect(
      await within(field.picker()).findByText('You don’t have any labels yet'),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('No labels')
    expect(field.chipNames()).toEqual([])
  })

  // tests.md: web-labels-ui C55
  it('shows skeletons while Try again reloads, then the labels', async () => {
    const field = renderLabelsField({
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })
    await field.user.click(field.editLabels())
    expect(
      await within(field.picker()).findByText("Couldn't load your labels"),
    ).toBeInTheDocument()
    const release = field.fake.holdNext('listLabels')

    await field.user.click(
      within(field.picker()).getByRole('button', { name: 'Try again' }),
    )

    await waitFor(() =>
      expect(field.picker().querySelector('[aria-busy="true"]')).not.toBeNull(),
    )
    expect(
      within(field.picker()).queryByText("Couldn't load your labels"),
    ).not.toBeInTheDocument()
    await act(async () => release())
    await waitFor(() => expect(field.optionNames()).toHaveLength(7))
    expect(field.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui C56
  it('closes and asks the host to open the Labels page from Go to Labels', async () => {
    const field = renderLabelsField({ stored: [] })
    await field.user.click(field.editLabels())

    await field.user.click(
      await within(field.picker()).findByRole('button', {
        name: 'Go to Labels',
      }),
    )

    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    expect(field.onManageLabels).toHaveBeenCalledOnce()
  })

  // tests.md: web-labels-ui C57
  it('closes the phone sheet and asks the host to open the Labels page from Manage labels', async () => {
    const field = renderLabelsField({ layout: 'phone' })
    await openAndWait(field)

    await field.user.click(
      within(field.picker()).getByRole('button', { name: 'Manage labels' }),
    )

    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    expect(field.onManageLabels).toHaveBeenCalledOnce()
  })

  // tests.md: web-labels-ui C58
  it('uses the sheet once the layout turns into a phone between opens', async () => {
    const field = renderLabelsField({ layout: 'wide' })
    await openAndWait(field)
    expect(
      within(field.picker()).queryByRole('button', { name: 'Done' }),
    ).not.toBeInTheDocument()
    await field.user.keyboard('{Escape}')
    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())

    act(() => field.media.setPhone(true))
    await openAndWait(field)

    expect(
      within(field.picker()).getByRole('button', { name: 'Done' }),
    ).toBeInTheDocument()
  })
})
