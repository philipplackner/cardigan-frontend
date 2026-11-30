import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi, type MockInstance } from 'vitest'
import { LABEL_COLORS } from '@/core/ui'
import { renderLabelsPage } from '../testing/renderLabelsPage'
import { sampleLabels } from '../testing/sampleLabels'
import type { LabelFieldError, LabelsDataAccess } from '../types'

const NAME_ERRORS = [
  'Enter a name.',
  'Use at most 30 characters.',
  'Use a single line without control characters.',
]
const CREATE_FAILED =
  'Couldn’t create the label. Check your connection and try again.'

const bug = sampleLabels.find((each) => each.name === 'bug')!
const withoutInfra = sampleLabels.filter((each) => each.name !== 'infra')

const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)))

function expectNoNameError(dialog: HTMLElement) {
  for (const message of NAME_ERRORS) {
    expect(within(dialog).queryByText(message)).not.toBeInTheDocument()
  }
  expect(
    within(dialog).queryByText(/You already have a label named/),
  ).not.toBeInTheDocument()
}

function expectNoToast() {
  expect(screen.queryByText(/Couldn’t/)).not.toBeInTheDocument()
  expect(screen.queryByText(/no longer exists/)).not.toBeInTheDocument()
}

const button = (dialog: HTMLElement, name: string) =>
  within(dialog).getByRole('button', { name })

async function openNewWhenLoaded(
  options: Parameters<typeof renderLabelsPage>[0] = {},
) {
  const page = renderLabelsPage(options)
  await page.loaded()
  const dialog = await page.openNew()
  return { ...page, dialog, createButton: () => button(dialog, 'Create label') }
}

describe('LabelDialog', () => {
  describe('New label', () => {
    // tests.md: web-labels-ui C38
    it('offers the 20 palette colors as radios in palette order', async () => {
      const { dialog } = await openNewWhenLoaded()

      const radios = within(
        within(dialog).getByRole('radiogroup', { name: 'Color' }),
      ).getAllByRole('radio')

      expect(radios).toHaveLength(20)
      expect(
        radios.map((radio) =>
          (radio.getAttribute('aria-label') ?? '').toLowerCase(),
        ),
      ).toEqual([...LABEL_COLORS])
      expect(radios[0]).toHaveAccessibleName('Red')
      expect(radios[19]).toHaveAccessibleName('Slate')
    })

    // tests.md: web-labels-ui C39
    it('discards the input on Cancel and opens with the defaults again', async () => {
      const page = await openNewWhenLoaded()

      await page.user.type(page.nameField(), 'x')
      await page.user.click(
        within(page.dialog).getByRole('radio', { name: 'Violet' }),
      )
      await page.user.click(button(page.dialog, 'Cancel'))
      expect(page.queryDialog('New label')).not.toBeInTheDocument()
      const reopened = await page.openNew()

      expect(page.nameField()).toHaveValue('')
      expect(within(reopened).getByRole('radio', { name: 'Red' })).toBeChecked()
      expect(
        within(reopened).getByRole('radio', { name: 'Violet' }),
      ).not.toBeChecked()
      expectNoNameError(reopened)
      expect(page.fake.calls('createLabel')).toBe(0)
    })

    // tests.md: web-labels-ui C40
    it('creates the label with the chosen color', async () => {
      const page = await openNewWhenLoaded()

      await page.user.type(page.nameField(), 'backend')
      await page.user.click(
        within(page.dialog).getByRole('radio', { name: 'Violet' }),
      )
      await page.user.click(page.createButton())

      await waitFor(() =>
        expect(page.fake.labels()).toContainEqual(
          expect.objectContaining({ name: 'backend', color: 'violet' }),
        ),
      )
    })

    // tests.md: web-labels-ui C41
    it('submits on Enter and ignores a second Enter while saving', async () => {
      const page = await openNewWhenLoaded()
      const release = page.fake.holdNext('createLabel')

      await page.user.type(page.nameField(), 'backend{Enter}')
      await page.user.keyboard('{Enter}')
      await act(async () => release())

      await waitFor(() =>
        expect(page.queryDialog('New label')).not.toBeInTheDocument(),
      )
      expect(page.fake.calls('createLabel')).toBe(1)
      expect(page.rowNames().filter((name) => name === 'backend')).toHaveLength(
        1,
      )
    })

    // tests.md: web-labels-ui C42
    it('disables the fields and Cancel while saving and ignores an outside click', async () => {
      const page = await openNewWhenLoaded()
      const release = page.fake.holdNext('createLabel')

      await page.user.type(page.nameField(), 'backend')
      await page.user.click(page.createButton())

      expect(page.nameField()).toBeDisabled()
      for (const radio of within(page.dialog).getAllByRole('radio')) {
        expect(radio).toBeDisabled()
      }
      expect(button(page.dialog, 'Cancel')).toBeDisabled()
      expect(page.createButton()).toBeDisabled()
      expect(page.createButton()).toHaveAttribute('aria-busy', 'true')
      const scrim = page.dialog.previousElementSibling
      expect(scrim).not.toBeNull()
      await page.user.pointer({ keys: '[MouseLeft]', target: scrim! })
      expect(page.dialog).toBeInTheDocument()
      expect(page.dialog).toBeVisible()
      expect(page.queryDialog('New label')).toBe(page.dialog)

      await act(async () => release())

      await waitFor(() =>
        expect(page.queryDialog('New label')).not.toBeInTheDocument(),
      )
      expect(page.fake.calls('createLabel')).toBe(1)
    })

    // tests.md: web-labels-ui C46
    it('composes a decomposed name for the clash check and quotes the composed name', async () => {
      const page = await openNewWhenLoaded({
        stored: [{ id: 'cafe', name: 'Café', color: 'amber' }],
      })

      await page.user.click(page.nameField())
      await page.user.paste('café')
      await page.user.click(page.createButton())

      expect(
        within(page.dialog).getByText('You already have a label named “café”.'),
      ).toBeInTheDocument()
      expect(page.fake.calls('createLabel')).toBe(0)
    })

    // tests.md: web-labels-ui C14
    it.each<[string, string]>([
      ['REQUIRED', 'Enter a name.'],
      ['INVALID_CHARACTER', 'Use a single line without control characters.'],
    ])('shows the server code %s as %j under Name', async (code, message) => {
      const page = await openNewWhenLoaded()
      page.fake.failNext('createLabel', {
        kind: 'invalid',
        fields: [{ field: 'name', code }],
      })

      await page.user.type(page.nameField(), 'ok')
      await page.user.click(page.createButton())

      expect(await within(page.dialog).findByText(message)).toBeInTheDocument()
      expect(page.dialog).toBeInTheDocument()
      expect(screen.queryByText(CREATE_FAILED)).not.toBeInTheDocument()
    })

    // tests.md: web-labels-ui C47
    it('shows the create toast for a field error that does not belong to Name', async () => {
      const page = await openNewWhenLoaded()
      const colorError: LabelFieldError = {
        field: 'color',
        code: 'INVALID_VALUE',
      }
      page.fake.failNext('createLabel', {
        kind: 'invalid',
        fields: [colorError],
      })

      await page.user.type(page.nameField(), 'backend')
      await page.user.click(page.createButton())

      expect(await screen.findByText(CREATE_FAILED)).toBeInTheDocument()
      expectNoNameError(page.dialog)
      expect(page.dialog).toBeInTheDocument()
    })

    // tests.md: web-labels-ui C48
    it('enables Create label again when the reload after a failed create fails', async () => {
      const page = await openNewWhenLoaded()
      page.fake.failNext('createLabel', { kind: 'other' })
      page.fake.failNext('listLabels', { kind: 'other' })

      await page.user.type(page.nameField(), 'backend')
      await page.user.click(page.createButton())
      await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))

      await waitFor(() => expect(page.createButton()).toBeEnabled())
      expect(page.dialog).toBeInTheDocument()
      expect(page.nameField()).toHaveValue('backend')
    })

    // tests.md: web-labels-ui C68
    it('shows the local clash again when the name goes back to one the reload brought in', async () => {
      const page = await openNewWhenLoaded({ stored: withoutInfra })
      page.fake.reset(sampleLabels)

      await page.user.type(page.nameField(), 'infra')
      await page.user.click(page.createButton())
      const clash = 'You already have a label named “infra”.'
      expect(await within(page.dialog).findByText(clash)).toBeInTheDocument()
      await waitFor(() => expect(page.rowNames()).toContain('infra'))
      await page.user.type(page.nameField(), '2')
      expect(within(page.dialog).queryByText(clash)).not.toBeInTheDocument()

      await page.user.type(page.nameField(), '{Backspace}')

      expect(within(page.dialog).getByText(clash)).toBeInTheDocument()
      expect(page.createButton()).toBeDisabled()
    })
  })

  describe('Edit label', () => {
    async function openEditWhenLoaded(
      name: string,
      options: Parameters<typeof renderLabelsPage>[0] = {},
    ) {
      const page = renderLabelsPage(options)
      await page.loaded()
      const dialog = await page.openEdit(name)
      return { ...page, dialog, saveButton: () => button(dialog, 'Save') }
    }

    // tests.md: web-labels-ui C43
    it('sends only the color when only the color changed', async () => {
      let updateLabel!: MockInstance<LabelsDataAccess['updateLabel']>
      const page = await openEditWhenLoaded('bug', {
        prepare: (fake) => {
          updateLabel = vi.spyOn(fake, 'updateLabel')
        },
      })

      await page.user.click(
        within(page.dialog).getByRole('radio', { name: 'Teal' }),
      )
      await page.user.click(page.saveButton())

      await waitFor(() =>
        expect(page.queryDialog('Edit label')).not.toBeInTheDocument(),
      )
      expect(updateLabel).toHaveBeenCalledExactlyOnceWith(bug.id, {
        color: 'teal',
      })
      expect(page.rowNames()).toEqual(sampleLabels.map((each) => each.name))
    })

    // tests.md: web-labels-ui C66
    it('sends the normalized name', async () => {
      let updateLabel!: MockInstance<LabelsDataAccess['updateLabel']>
      const page = await openEditWhenLoaded('bug', {
        prepare: (fake) => {
          updateLabel = vi.spyOn(fake, 'updateLabel')
        },
      })

      await page.user.clear(page.nameField())
      await page.user.type(page.nameField(), '  zeta ')
      await page.user.click(page.saveButton())

      await waitFor(() =>
        expect(updateLabel).toHaveBeenCalledExactlyOnceWith(bug.id, {
          name: 'zeta',
        }),
      )
    })

    // tests.md: web-labels-ui C45
    it('shows a server clash under Name, stays open and reloads the labels', async () => {
      const page = await openEditWhenLoaded('bug', { stored: withoutInfra })
      page.fake.reset(sampleLabels)

      await page.user.clear(page.nameField())
      await page.user.type(page.nameField(), 'infra')
      await page.user.click(page.saveButton())

      expect(
        await within(page.dialog).findByText(
          'You already have a label named “infra”.',
        ),
      ).toBeInTheDocument()
      expect(page.dialog).toBeInTheDocument()
      await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))
    })

    // tests.md: web-labels-ui C67
    it('shows nothing and keeps the input when the session ends during a save', async () => {
      const page = await openEditWhenLoaded('bug')
      page.fake.failNext('updateLabel', { kind: 'sessionEnded' })

      await page.user.clear(page.nameField())
      await page.user.type(page.nameField(), 'defect')
      await page.user.click(page.saveButton())
      await waitFor(() => expect(page.fake.calls('updateLabel')).toBe(1))
      await waitFor(() =>
        expect(page.saveButton()).not.toHaveAttribute('aria-busy'),
      )
      await settle()

      expectNoToast()
      expect(page.dialog).toBeInTheDocument()
      expect(page.nameField()).toHaveValue('defect')
      expectNoNameError(page.dialog)
    })

    // tests.md: web-labels-ui C69
    it('leaves the edited label out of the live clash check', async () => {
      const page = await openEditWhenLoaded('bug')

      await page.user.clear(page.nameField())
      await page.user.click(page.saveButton())
      expect(within(page.dialog).getByText('Enter a name.')).toBeInTheDocument()

      await page.user.type(page.nameField(), 'API')
      expect(
        within(page.dialog).getByText('You already have a label named “API”.'),
      ).toBeInTheDocument()
      expect(page.saveButton()).toBeDisabled()

      await page.user.clear(page.nameField())
      await page.user.type(page.nameField(), 'BUG')
      expectNoNameError(page.dialog)
      expect(page.saveButton()).toBeEnabled()
      expect(page.fake.calls('updateLabel')).toBe(0)
    })
  })
})
