import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderLabelsPage } from '../testing/renderLabelsPage'
import { sampleLabels } from '../testing/sampleLabels'
import type { Label } from '../types'

const COUNT = /\d[\d,]* labels?$/

const label = (name: string, color: Label['color'] = 'blue'): Label => ({
  id: `id-${name}`,
  name,
  color,
})
const api = label('api')
const bug = label('bug', 'red')
const web = label('web', 'teal')

describe('LabelsPageRoot', () => {
  // tests.md: web-labels-ui C65
  it('keeps the server order, even when it is not the folded order', async () => {
    const page = renderLabelsPage({
      wrap: (fake) => ({
        ...fake,
        listLabels: async () => [label('web'), label('api'), label('Bug')],
      }),
    })

    await waitFor(() => expect(page.rowNames()).toHaveLength(3))

    expect(page.rowNames()).toEqual(['web', 'api', 'Bug'])
  })

  // tests.md: web-labels-ui C34
  it('shows the empty state after the last label is deleted, without a reload', async () => {
    const page = renderLabelsPage({ stored: [api] })
    await page.loaded()

    const dialog = await page.openDelete('api')
    await page.user.click(
      within(dialog).getByRole('button', { name: 'Delete label' }),
    )

    expect(await page.main().findByText('No labels yet')).toBeInTheDocument()
    expect(page.main().queryByText(COUNT)).not.toBeInTheDocument()
    expect(page.fake.calls('listLabels')).toBe(1)
  })

  // tests.md: web-labels-ui C35
  it('leaves the empty state when the first label is created', async () => {
    const page = renderLabelsPage({ stored: [] })
    await page.loaded()

    await page.user.click(page.emptyStateNewLabel())
    await page.user.type(page.nameField(), 'api')
    await page.user.click(
      within(page.dialog('New label')).getByRole('button', {
        name: 'Create label',
      }),
    )

    await waitFor(() => expect(page.rowNames()).toEqual(['api']))
    expect(page.main().getAllByText('1 label').length).toBeGreaterThan(0)
    expect(page.main().queryByText('No labels yet')).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui C36
  it('shows a label created during the first load exactly once', async () => {
    let releaseList = () => {}
    const page = renderLabelsPage({
      stored: [api],
      prepare: (fake) => {
        releaseList = fake.holdNext('listLabels')
      },
    })

    const dialog = await page.openNew()
    await page.user.type(page.nameField(), 'backend')
    await page.user.click(
      within(dialog).getByRole('button', { name: 'Create label' }),
    )
    await waitFor(() =>
      expect(page.queryDialog('New label')).not.toBeInTheDocument(),
    )
    await act(async () => releaseList())

    await waitFor(() => expect(page.rowNames()).toEqual(['api', 'backend']))
  })

  // tests.md: web-labels-ui C37
  it('leaves the clash check to the server in the load error state', async () => {
    const page = renderLabelsPage({
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })
    expect(
      await page.main().findByText('Couldn’t load your labels'),
    ).toBeInTheDocument()

    const dialog = await page.openNew()
    await page.user.type(page.nameField(), 'bug')
    await page.user.click(
      within(dialog).getByRole('button', { name: 'Create label' }),
    )

    expect(
      await within(dialog).findByText('You already have a label named “bug”.'),
    ).toBeInTheDocument()
    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui C44
  it('re-sorts a renamed label by code point, not by locale', async () => {
    const page = renderLabelsPage({ stored: [api, bug, web] })
    await page.loaded()

    await page.openEdit('api')
    await page.user.clear(page.nameField())
    await page.user.type(page.nameField(), 'Äpfel')
    await page.user.click(
      within(page.dialog('Edit label')).getByRole('button', { name: 'Save' }),
    )

    await waitFor(() =>
      expect(page.rowNames()).toEqual(['bug', 'web', 'Äpfel']),
    )
  })

  describe('Delete label dialog', () => {
    // tests.md: web-labels-ui C49
    it('closes on Cancel without a request', async () => {
      const page = renderLabelsPage()
      await page.loaded()

      const dialog = await page.openDelete('bug')
      await page.user.click(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      )

      expect(page.queryDialog('Delete label “bug”?')).not.toBeInTheDocument()
      expect(page.fake.calls('deleteLabel')).toBe(0)
      expect(page.rowNames()).toContain('bug')
    })

    // tests.md: web-labels-ui C49
    it('sends one request for a double click and stays open while it runs', async () => {
      const page = renderLabelsPage()
      await page.loaded()
      const release = page.fake.holdNext('deleteLabel')

      const dialog = await page.openDelete('bug')
      const confirm = within(dialog).getByRole('button', {
        name: 'Delete label',
      })
      await page.user.dblClick(confirm)

      expect(page.fake.calls('deleteLabel')).toBe(1)
      expect(confirm).toHaveAttribute('aria-busy', 'true')
      expect(confirm).toBeDisabled()
      expect(
        within(dialog).getByRole('button', { name: 'Cancel' }),
      ).toBeDisabled()
      await page.user.keyboard('{Escape}')
      expect(page.dialog('Delete label “bug”?')).toBeInTheDocument()

      await act(async () => release())

      await waitFor(() =>
        expect(page.queryDialog('Delete label “bug”?')).not.toBeInTheDocument(),
      )
      expect(page.fake.calls('deleteLabel')).toBe(1)
      expect(page.rowNames()).not.toContain('bug')
    })

    // tests.md: web-labels-ui C67
    it('shows nothing and keeps the row when the session ends during a delete', async () => {
      const page = renderLabelsPage()
      await page.loaded()
      page.fake.failNext('deleteLabel', { kind: 'sessionEnded' })

      const dialog = await page.openDelete('bug')
      const confirm = within(dialog).getByRole('button', {
        name: 'Delete label',
      })
      await page.user.click(confirm)

      await waitFor(() => expect(page.fake.calls('deleteLabel')).toBe(1))
      await waitFor(() => expect(confirm).not.toHaveAttribute('aria-busy'))
      await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))
      expect(page.dialog('Delete label “bug”?')).toBeInTheDocument()
      expect(screen.queryByText(/Couldn’t delete/)).not.toBeInTheDocument()
      expect(screen.queryByText(/no longer exists/)).not.toBeInTheDocument()
      expect(page.rowNames()).toEqual(sampleLabels.map((each) => each.name))
    })
  })
})
