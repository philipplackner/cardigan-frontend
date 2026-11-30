import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi, type MockInstance } from 'vitest'
import { renderLabelsField } from './testing/renderLabelsField'
import { renderLabelsPage } from './testing/renderLabelsPage'
import { sampleLabels } from './testing/sampleLabels'
import type { Label, LabelsDataAccess } from './index'

const NAME_ERRORS = [
  'Enter a name.',
  'Use at most 30 characters.',
  'Use a single line without control characters.',
]
const CREATE_FAILED =
  'Couldn’t create the label. Check your connection and try again.'
const COUNT = /\d[\d,]* labels?$/

const label = (name: string, color: Label['color'] = 'blue'): Label => ({
  id: `id-${name}`,
  name,
  color,
})
const named = (name: string) => sampleLabels.find((each) => each.name === name)!
const sampleNames = sampleLabels.map((each) => each.name)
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

const button = (container: HTMLElement, name: string) =>
  within(container).getByRole('button', { name })

type PageOptions = Parameters<typeof renderLabelsPage>[0]

async function loadedPage(options: PageOptions = {}) {
  const page = renderLabelsPage(options)
  await page.loaded()
  return page
}

async function newLabelDialog(options: PageOptions = {}) {
  const page = await loadedPage(options)
  const dialog = await page.openNew()
  return {
    ...page,
    dialog,
    createButton: () => button(dialog, 'Create label'),
  }
}

async function editLabelDialog(name: string, options: PageOptions = {}) {
  const page = await loadedPage(options)
  const dialog = await page.openEdit(name)
  return { ...page, dialog, saveButton: () => button(dialog, 'Save') }
}

type Field = ReturnType<typeof renderLabelsField>

async function openPicker(field: Pick<Field, 'user' | 'editLabels'>) {
  await field.user.click(field.editLabels())
}

async function openPickerAndWait(field: Field, count = 7) {
  await openPicker(field)
  await waitFor(() => expect(field.optionNames()).toHaveLength(count))
  await waitFor(() =>
    expect(field.picker().querySelector('[aria-busy="true"]')).toBeNull(),
  )
}

const searchField = (picker: HTMLElement) =>
  within(picker).getByRole('textbox', { name: 'Find a label' })

describe('Labels page', () => {
  // tests.md: web-labels-ui A01
  it('shows the title, the count and New label in the wide header, then the intro and the rows', async () => {
    const page = renderLabelsPage()

    await waitFor(() => expect(page.rowNames()).toHaveLength(7))

    expect(
      page.main().getByRole('heading', { name: 'Labels' }),
    ).toBeInTheDocument()
    expect(page.main().getAllByText('7 labels').length).toBeGreaterThan(0)
    expect(page.main().queryByText('7 label')).not.toBeInTheDocument()
    expect(
      page.main().getAllByRole('button', { name: 'New label' }).length,
    ).toBeGreaterThan(0)
    expect(
      page.main().getAllByText('Labels are shared across all your boards.')
        .length,
    ).toBeGreaterThan(0)
    expect(page.rowNames()).toEqual(sampleNames)
  })

  // tests.md: web-labels-ui A02
  it('shows Back, Labels and New label in the phone app bar and no refresh control', async () => {
    const page = renderLabelsPage()
    await waitFor(() => expect(page.rowNames()).toHaveLength(7))

    expect(
      page.appBar().getByRole('button', { name: 'Back' }),
    ).toBeInTheDocument()
    expect(
      page.appBar().getByRole('button', { name: 'New label' }),
    ).toBeInTheDocument()
    expect(page.appBar().getByText('Labels')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /refresh/i }),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A03
  it('asks the app to go back from the phone Back button', async () => {
    const page = await loadedPage()

    await page.user.click(page.appBar().getByRole('button', { name: 'Back' }))

    expect(page.onBack).toHaveBeenCalledOnce()
  })

  // tests.md: web-labels-ui A04
  it('keeps the order the server returns', async () => {
    const page = renderLabelsPage({
      wrap: (fake) => ({
        ...fake,
        listLabels: async () => [label('api'), label('Bug'), label('frontend')],
      }),
    })

    await waitFor(() => expect(page.rowNames()).toHaveLength(3))

    expect(page.rowNames()).toEqual(['api', 'Bug', 'frontend'])
  })

  // tests.md: web-labels-ui A05
  it('opens Edit label from a row with the label’s name and color', async () => {
    const page = await loadedPage({
      stored: [label('api'), label('bug', 'teal'), label('web', 'red')],
    })

    const dialog = await page.openEdit('bug')

    expect(page.nameField()).toHaveValue('bug')
    expect(within(dialog).getByRole('radio', { name: 'Teal' })).toBeChecked()
    expect(within(dialog).getByRole('radio', { name: 'Red' })).not.toBeChecked()
    expect(button(dialog, 'Cancel')).toBeInTheDocument()
    expect(button(dialog, 'Save')).toBeInTheDocument()
    expect(
      within(dialog).queryByRole('button', { name: 'Create label' }),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A06
  it('reads "1 label" for one label', async () => {
    const page = await loadedPage({ stored: [label('api')] })

    expect(page.main().getAllByText('1 label').length).toBeGreaterThan(0)
    expect(page.main().queryByText('1 labels')).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A07
  it('shows no count while the first load runs', () => {
    const page = renderLabelsPage({
      prepare: (fake) => void fake.holdNext('listLabels'),
    })

    expect(
      page.main().getByRole('heading', { name: 'Labels' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(COUNT)).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A08
  it('shows skeleton rows during the first load and keeps New label usable', async () => {
    const page = renderLabelsPage({
      prepare: (fake) => void fake.holdNext('listLabels'),
    })

    expect(
      screen.getByRole('main').querySelector('[aria-busy="true"]'),
    ).not.toBeNull()
    expect(page.rowNames()).toEqual([])

    await page.user.click(page.headerNewLabel())

    expect(page.dialog('New label')).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A09
  it('shows the empty state when there are no labels', async () => {
    const page = await loadedPage({ stored: [] })

    expect(page.main().getByText('No labels yet')).toBeInTheDocument()
    expect(
      page
        .main()
        .getByText(
          'Labels work across all your boards. Create one, then add it to cards from the card detail.',
        ),
    ).toBeInTheDocument()
    await page.user.click(page.emptyStateNewLabel())

    expect(page.dialog('New label')).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A10
  it('shows the load error state when the first load fails', async () => {
    const page = renderLabelsPage({
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })

    expect(
      await page.main().findByText('Couldn’t load your labels'),
    ).toBeInTheDocument()
    expect(
      page.main().getByText('Check your connection and try again.'),
    ).toBeInTheDocument()
    expect(
      page.main().getByRole('button', { name: 'Try again' }),
    ).toBeInTheDocument()
    expect(page.main().queryByText('No labels yet')).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A11
  it('shows the loading state on Try again, then the labels', async () => {
    const page = renderLabelsPage({
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })
    await page.main().findByText('Couldn’t load your labels')
    const release = page.fake.holdNext('listLabels')

    await page.user.click(
      page.main().getByRole('button', { name: 'Try again' }),
    )

    await waitFor(() =>
      expect(
        screen.getByRole('main').querySelector('[aria-busy="true"]'),
      ).not.toBeNull(),
    )
    expect(
      page.main().queryByText('Couldn’t load your labels'),
    ).not.toBeInTheDocument()
    await act(async () => release())
    await waitFor(() => expect(page.rowNames()).toEqual(sampleNames))
    expect(page.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui A62
  it('names the row buttons with the label name in curly quotes', async () => {
    const page = await loadedPage()

    expect(
      page.main().getByRole('button', { name: 'Edit “bug”' }),
    ).toBeInTheDocument()
    expect(
      page.main().getByRole('button', { name: 'Delete “bug”' }),
    ).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A65
  it('shows the wide loading layout without a count', () => {
    const page = renderLabelsPage({
      prepare: (fake) => void fake.holdNext('listLabels'),
    })

    expect(
      page.main().getByRole('heading', { name: 'Labels' }),
    ).toBeInTheDocument()
    expect(page.headerNewLabel()).toBeInTheDocument()
    expect(page.main().queryByText(COUNT)).not.toBeInTheDocument()
    expect(
      screen.getByRole('main').querySelector('[aria-busy="true"]'),
    ).not.toBeNull()
  })
})

describe('New label and Edit label dialogs', () => {
  // tests.md: web-labels-ui A12
  it('opens New label empty and focused with Red selected', async () => {
    const { dialog, nameField } = await newLabelDialog()

    expect(nameField()).toHaveValue('')
    await waitFor(() => expect(nameField()).toHaveFocus())
    expect(within(dialog).getByRole('radio', { name: 'Red' })).toBeChecked()
    expect(within(dialog).getByText('Red')).toBeInTheDocument()
    expect(button(dialog, 'Cancel')).toBeInTheDocument()
    expect(button(dialog, 'Create label')).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A13
  it('updates the preview and the color name with the input', async () => {
    const { user, dialog, nameField } = await newLabelDialog()

    await user.type(nameField(), 'backend')
    await user.click(within(dialog).getByRole('radio', { name: 'Violet' }))

    expect(within(dialog).getByRole('radio', { name: 'Violet' })).toBeChecked()
    expect(within(dialog).getByText('Violet')).toBeInTheDocument()
    const preview = within(dialog).getByRole('group', { name: 'Preview' })
    expect(within(preview).getAllByText('backend')).toHaveLength(2)
    const colored = preview.querySelectorAll('[data-color]')
    expect(colored.length).toBeGreaterThan(0)
    for (const element of colored) {
      expect(element).toHaveAttribute('data-color', 'violet')
    }
  })

  // tests.md: web-labels-ui A63
  it('announces the Red swatch as selected', async () => {
    const { dialog } = await newLabelDialog()

    const colors = within(dialog).getByRole('radiogroup', { name: 'Color' })

    expect(within(colors).getByRole('radio', { name: 'Red' })).toBeChecked()
  })

  // tests.md: web-labels-ui A14
  it('shows "Enter a name." for a name of only spaces and sends nothing', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog()

    await user.type(nameField(), '   ')
    await user.click(createButton())

    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
    expect(dialog).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A15
  it('accepts 30 letters with surrounding spaces and sends them trimmed', async () => {
    const page = await newLabelDialog()

    await page.user.type(page.nameField(), '  ' + 'a'.repeat(30) + ' ')
    await page.user.click(page.createButton())

    await waitFor(() =>
      expect(page.queryDialog('New label')).not.toBeInTheDocument(),
    )
    expect(page.fake.labels().map((each) => each.name)).toContain(
      'a'.repeat(30),
    )
    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui A16
  it('shows "Use at most 30 characters." for 31 code points', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog()

    await user.type(nameField(), 'a'.repeat(31))
    await user.click(createButton())

    expect(
      within(dialog).getByText('Use at most 30 characters.'),
    ).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A17
  it('shows the control-character message for a pasted tab', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog()

    await user.click(nameField())
    await user.paste('bug\tfix')
    await user.click(createButton())

    expect(
      within(dialog).getByText('Use a single line without control characters.'),
    ).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A18
  it('shows no error before the first submit', async () => {
    const { user, dialog, nameField, createButton } = await newLabelDialog()

    await user.type(nameField(), 'a')
    await user.clear(nameField())

    expect(within(dialog).queryByText('Enter a name.')).not.toBeInTheDocument()
    expect(createButton()).toBeEnabled()
  })

  // tests.md: web-labels-ui A19
  it('clears the error while typing after the first submit', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog()
    await user.click(createButton())
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()
    expect(createButton()).toBeDisabled()

    await user.type(nameField(), 'x')

    expect(within(dialog).queryByText('Enter a name.')).not.toBeInTheDocument()
    expect(createButton()).toBeEnabled()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A20
  it('finds a clash ignoring case and quotes the entered name', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog({ stored: [label('Bug')] })

    await user.type(nameField(), 'bug')
    await user.click(createButton())

    expect(
      within(dialog).getByText('You already have a label named “bug”.'),
    ).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A21
  it('finds a clash after full case folding', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog({ stored: [label('Straße')] })

    await user.type(nameField(), 'STRASSE')
    await user.click(createButton())

    expect(
      within(dialog).getByText('You already have a label named “STRASSE”.'),
    ).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A22
  it('lets a label take its own name in another case', async () => {
    const page = await editLabelDialog('bug', { stored: [label('bug')] })

    await page.user.clear(page.nameField())
    await page.user.type(page.nameField(), 'Bug')
    await page.user.click(page.saveButton())

    await waitFor(() =>
      expect(page.queryDialog('Edit label')).not.toBeInTheDocument(),
    )
    expect(page.fake.calls('updateLabel')).toBe(1)
    expect(page.rowNames()).toEqual(['Bug'])
  })

  // tests.md: web-labels-ui A23
  it('leaves the clash check to the server while the labels load', async () => {
    const page = renderLabelsPage({
      prepare: (fake) => void fake.holdNext('listLabels'),
    })

    const dialog = await page.openNew()
    await page.user.type(page.nameField(), 'bug')
    await page.user.click(button(dialog, 'Create label'))

    expect(
      await within(dialog).findByText('You already have a label named “bug”.'),
    ).toBeInTheDocument()
    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui A24
  it('shows a server clash under Name, stays open and reloads the labels', async () => {
    const page = await newLabelDialog({ stored: withoutInfra })
    page.fake.reset(sampleLabels)
    expect(page.fake.calls('listLabels')).toBe(1)

    await page.user.type(page.nameField(), 'infra')
    await page.user.click(page.createButton())

    expect(
      await within(page.dialog).findByText(
        'You already have a label named “infra”.',
      ),
    ).toBeInTheDocument()
    expect(page.dialog).toBeInTheDocument()
    await waitFor(() => expect(page.rowNames()).toContain('infra'))
    expect(page.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui A75
  it('quotes the normalized name in a server clash', async () => {
    const page = await newLabelDialog({ stored: withoutInfra })
    page.fake.reset(sampleLabels)

    await page.user.type(page.nameField(), '  infra ')
    await page.user.click(page.createButton())

    expect(
      await within(page.dialog).findByText(
        'You already have a label named “infra”.',
      ),
    ).toBeInTheDocument()
    expect(
      within(page.dialog).queryByText(/“ {2}infra ”/),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A25
  it('shows a server TOO_LONG under Name', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', {
      kind: 'invalid',
      fields: [{ field: 'name', code: 'TOO_LONG', max: 30 }],
    })

    await page.user.type(page.nameField(), 'ok')
    await page.user.click(page.createButton())

    expect(
      await within(page.dialog).findByText('Use at most 30 characters.'),
    ).toBeInTheDocument()
    expect(page.dialog).toBeInTheDocument()
    expectNoToast()
  })

  // tests.md: web-labels-ui A26
  it('shows the control-character message for an unknown name code', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', {
      kind: 'invalid',
      fields: [{ field: 'name', code: 'NEW_CODE' }],
    })

    await page.user.type(page.nameField(), 'ok')
    await page.user.click(page.createButton())

    expect(
      await within(page.dialog).findByText(
        'Use a single line without control characters.',
      ),
    ).toBeInTheDocument()
    expect(page.dialog).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A27
  it('puts a created label at its folded-name position without a reload or toast', async () => {
    const page = await newLabelDialog({
      stored: [label('api'), label('web')],
    })

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())

    await waitFor(() =>
      expect(page.queryDialog('New label')).not.toBeInTheDocument(),
    )
    expect(page.rowNames()).toEqual(['api', 'backend', 'web'])
    expect(page.fake.calls('listLabels')).toBe(1)
    expectNoToast()
    expect(page.main().getAllByText('3 labels').length).toBeGreaterThan(0)
  })

  // tests.md: web-labels-ui A28
  it('moves a renamed label to its new position without a reload', async () => {
    const page = await editLabelDialog('bug', {
      stored: [label('api'), label('bug'), label('web')],
    })

    await page.user.clear(page.nameField())
    await page.user.type(page.nameField(), 'zeta')
    await page.user.click(page.saveButton())

    await waitFor(() =>
      expect(page.queryDialog('Edit label')).not.toBeInTheDocument(),
    )
    expect(page.rowNames()).toEqual(['api', 'web', 'zeta'])
    expect(page.fake.calls('listLabels')).toBe(1)
  })

  // tests.md: web-labels-ui A29
  it('closes an unchanged Edit without a request', async () => {
    const page = await editLabelDialog('bug')

    await page.user.click(page.saveButton())

    expect(page.queryDialog('Edit label')).not.toBeInTheDocument()
    expect(page.fake.calls('updateLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A73
  it('treats a name with only a space added as unchanged', async () => {
    const page = await editLabelDialog('bug')

    await page.user.type(page.nameField(), ' ')
    await page.user.click(page.saveButton())

    expect(page.queryDialog('Edit label')).not.toBeInTheDocument()
    expect(page.fake.calls('updateLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A30
  it('closes, names the old label in a toast and reloads when the label is gone', async () => {
    const page = await editLabelDialog('bug')
    // Deleted elsewhere: the update gets a 404 and the reload no longer has it.
    page.fake.reset(sampleLabels.filter((each) => each.name !== 'bug'))

    await page.user.clear(page.nameField())
    await page.user.type(page.nameField(), 'defect')
    await page.user.click(page.saveButton())

    expect(
      await screen.findByText('“bug” no longer exists.'),
    ).toBeInTheDocument()
    expect(page.queryDialog('Edit label')).not.toBeInTheDocument()
    await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))
    await waitFor(() => expect(page.rowNames()).not.toContain('bug'))
    expect(
      screen.queryByText(/“defect” no longer exists/),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A33
  it('stays open on Escape while creating', async () => {
    const page = await newLabelDialog()
    const release = page.fake.holdNext('createLabel')

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())
    await page.user.keyboard('{Escape}')

    expect(page.dialog).toBeInTheDocument()
    expect(page.queryDialog('New label')).toBe(page.dialog)
    await act(async () => release())
    await waitFor(() =>
      expect(page.queryDialog('New label')).not.toBeInTheDocument(),
    )
    expect(page.rowNames()).toContain('backend')
    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui A34
  it('sends a failed create exactly once', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'other' })

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())
    await screen.findByText(CREATE_FAILED)
    await settle()

    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui A35
  it('keeps the input and shows a toast when a create fails offline', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'other' })

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(
      within(page.dialog).getByRole('radio', { name: 'Violet' }),
    )
    await page.user.click(page.createButton())

    expect(await screen.findByText(CREATE_FAILED)).toBeInTheDocument()
    expect(page.dialog).toBeInTheDocument()
    expect(page.nameField()).toHaveValue('backend')
    expect(
      within(page.dialog).getByRole('radio', { name: 'Violet' }),
    ).toBeChecked()
  })

  // tests.md: web-labels-ui A36
  it('keeps Create label disabled until the reload after a failed create finishes', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'other' })
    const release = page.fake.holdNext('listLabels')

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())
    await screen.findByText(CREATE_FAILED)
    await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))

    expect(page.createButton()).toBeDisabled()
    await act(async () => release())
    await waitFor(() => expect(page.createButton()).toBeEnabled())
    expect(page.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui A76
  it('enables Create label again when the reload after a failed create fails too', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'other' })
    page.fake.failNext('listLabels', { kind: 'other' })

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())
    await screen.findByText(CREATE_FAILED)
    await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))

    await waitFor(() => expect(page.createButton()).toBeEnabled())
    expect(page.nameField()).toHaveValue('backend')
    expect(page.dialog).toBeInTheDocument()
    expect(page.rowNames()).toEqual(sampleNames)
  })

  // tests.md: web-labels-ui A37
  it('catches a create that reached the server despite a lost response', async () => {
    const page = await newLabelDialog({ stored: withoutInfra })
    page.fake.applyThenFailNextCreate()

    await page.user.type(page.nameField(), 'infra')
    await page.user.click(page.createButton())
    await screen.findByText(CREATE_FAILED)
    await waitFor(() => expect(page.fake.calls('listLabels')).toBe(2))
    await waitFor(() => expect(page.createButton()).toBeEnabled())
    await page.user.click(page.createButton())

    expect(
      await within(page.dialog).findByText(
        'You already have a label named “infra”.',
      ),
    ).toBeInTheDocument()
    expect(page.fake.calls('createLabel')).toBe(1)
  })

  // tests.md: web-labels-ui A38
  it('shows the create toast for an error without a field', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'invalid', fields: [] })

    await page.user.type(page.nameField(), 'backend')
    await page.user.click(page.createButton())

    expect(await screen.findByText(CREATE_FAILED)).toBeInTheDocument()
    expect(page.dialog).toBeInTheDocument()
    expectNoNameError(page.dialog)
  })

  // tests.md: web-labels-ui A39
  it('names the old label in the toast when a save fails with 500 and keeps the input', async () => {
    const page = await editLabelDialog('bug')
    page.fake.failNext('updateLabel', { kind: 'other' })

    await page.user.clear(page.nameField())
    await page.user.type(page.nameField(), 'defect')
    await page.user.click(page.saveButton())

    expect(
      await screen.findByText(
        'Couldn’t save “bug”. Check your connection and try again.',
      ),
    ).toBeInTheDocument()
    expect(page.queryDialog('Edit label')).toBe(page.dialog)
    expect(page.nameField()).toHaveValue('defect')
  })

  // tests.md: web-labels-ui A66
  it('gives Edit label the same button layout as New label', async () => {
    const page = await loadedPage()
    const newDialog = await page.openNew()
    const newCancel = button(newDialog, 'Cancel')
    const newClasses = {
      cancel: newCancel.className,
      primary: button(newDialog, 'Create label').className,
      row: newCancel.parentElement?.className,
    }
    await page.user.click(newCancel)

    const editDialog = await page.openEdit('bug')
    const editCancel = button(editDialog, 'Cancel')

    expect(editCancel.className).toBe(newClasses.cancel)
    expect(button(editDialog, 'Save').className).toBe(newClasses.primary)
    expect(editCancel.parentElement?.className).toBe(newClasses.row)
  })

  // tests.md: web-labels-ui A67
  it('shows a clash while typing after the first submit', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog({ stored: [label('Bug')] })
    await user.click(createButton())
    expect(within(dialog).getByText('Enter a name.')).toBeInTheDocument()

    await user.type(nameField(), 'bug')

    expect(
      within(dialog).getByText('You already have a label named “bug”.'),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText('Enter a name.')).not.toBeInTheDocument()
    expect(createButton()).toBeDisabled()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A68
  it('clears a server clash as soon as the name changes', async () => {
    const page = await newLabelDialog({ stored: withoutInfra })
    page.fake.reset(sampleLabels)
    await page.user.type(page.nameField(), 'infra')
    await page.user.click(page.createButton())
    const clash = 'You already have a label named “infra”.'
    await within(page.dialog).findByText(clash)
    await waitFor(() => expect(page.rowNames()).toContain('infra'))

    await page.user.type(page.nameField(), '2')

    expect(within(page.dialog).queryByText(clash)).not.toBeInTheDocument()
    expect(page.createButton()).toBeEnabled()
  })

  // tests.md: web-labels-ui A69
  it('quotes the normalized name in a local clash', async () => {
    const { user, dialog, nameField, createButton, fake } =
      await newLabelDialog({ stored: [label('Café')] })

    await user.type(nameField(), '  café ')
    await user.click(createButton())

    expect(
      within(dialog).getByText('You already have a label named “café”.'),
    ).toBeInTheDocument()
    expect(fake.calls('createLabel')).toBe(0)
  })

  // tests.md: web-labels-ui A70
  it('sends the trimmed name', async () => {
    let createLabel!: MockInstance<LabelsDataAccess['createLabel']>
    const page = await newLabelDialog({
      prepare: (fake) => {
        createLabel = vi.spyOn(fake, 'createLabel')
      },
    })

    await page.user.type(page.nameField(), '  backend ')
    await page.user.click(page.createButton())

    await waitFor(() =>
      expect(createLabel).toHaveBeenCalledExactlyOnceWith({
        name: 'backend',
        color: 'red',
      }),
    )
  })

  // tests.md: web-labels-ui A71
  it('sends one request when Create label is activated twice', async () => {
    const page = await newLabelDialog()
    const release = page.fake.holdNext('createLabel')
    await page.user.type(page.nameField(), 'backend')

    await page.user.dblClick(page.createButton())
    await act(async () => release())

    await waitFor(() =>
      expect(page.queryDialog('New label')).not.toBeInTheDocument(),
    )
    expect(page.fake.calls('createLabel')).toBe(1)
    expect(page.rowNames().filter((name) => name === 'backend')).toHaveLength(1)
  })

  // tests.md: web-labels-ui A72
  it('shows nothing when the session ends while creating', async () => {
    const page = await newLabelDialog()
    page.fake.failNext('createLabel', { kind: 'sessionEnded' })
    await page.user.type(page.nameField(), 'backend')

    await page.user.click(page.createButton())
    await waitFor(() => expect(page.fake.calls('createLabel')).toBe(1))
    await waitFor(() =>
      expect(page.createButton()).not.toHaveAttribute('aria-busy'),
    )
    await settle()

    expectNoToast()
    expectNoNameError(page.dialog)
    expect(page.dialog).toBeInTheDocument()
    expect(page.nameField()).toHaveValue('backend')
  })
})

describe('Delete label dialog', () => {
  // tests.md: web-labels-ui A31
  it('removes the row without a reload or toast', async () => {
    const page = await loadedPage()

    const dialog = await page.openDelete('bug')
    expect(
      within(dialog).getByText(
        'It will be removed from every card that uses it, on all boards. This can’t be undone.',
      ),
    ).toBeInTheDocument()
    await page.user.click(button(dialog, 'Delete label'))

    await waitFor(() =>
      expect(page.queryDialog('Delete label “bug”?')).not.toBeInTheDocument(),
    )
    expect(
      page.main().queryByRole('button', { name: 'Edit “bug”' }),
    ).not.toBeInTheDocument()
    expect(page.fake.calls('listLabels')).toBe(1)
    expectNoToast()
    expect(page.main().getAllByText('6 labels').length).toBeGreaterThan(0)
  })

  // tests.md: web-labels-ui A32
  it('counts a 404 as deleted', async () => {
    const page = await loadedPage()
    page.fake.failNext('deleteLabel', { kind: 'notFound' })

    const dialog = await page.openDelete('bug')
    await page.user.click(button(dialog, 'Delete label'))

    await waitFor(() =>
      expect(page.queryDialog('Delete label “bug”?')).not.toBeInTheDocument(),
    )
    expect(page.rowNames()).not.toContain('bug')
    expectNoToast()
  })

  // tests.md: web-labels-ui A40
  it('stays open with a toast when the delete fails with 500', async () => {
    const page = await loadedPage()
    page.fake.failNext('deleteLabel', { kind: 'other' })

    const dialog = await page.openDelete('bug')
    await page.user.click(button(dialog, 'Delete label'))

    expect(
      await screen.findByText(
        'Couldn’t delete “bug”. Check your connection and try again.',
      ),
    ).toBeInTheDocument()
    expect(page.dialog('Delete label “bug”?')).toBeInTheDocument()
    expect(page.rowNames()).toContain('bug')
  })
})

describe('Labels field', () => {
  // tests.md: web-labels-ui A41
  it('sorts the chips by folded name without loading anything', () => {
    const field = renderLabelsField({
      labels: [label('frontend'), label('Bug'), label('api')],
    })

    expect(field.chipNames()).toEqual([
      'Label api',
      'Label Bug',
      'Label frontend',
    ])
    expect(field.fake.calls('listLabels')).toBe(0)
    for (const chip of screen.getAllByLabelText(/^Label /)) {
      expect(within(chip).queryByRole('button')).not.toBeInTheDocument()
    }
  })

  // tests.md: web-labels-ui A42
  it('shows "No labels" and Edit labels without a selection', () => {
    const field = renderLabelsField({ labels: [] })

    expect(screen.getByText('No labels')).toBeInTheDocument()
    expect(field.editLabels()).toBeInTheDocument()
  })

  // tests.md: web-labels-ui A43
  it('disables Edit labels and keeps the chips when the host disables the field', async () => {
    const field = renderLabelsField({ labels: [named('api')], disabled: true })

    expect(field.editLabels()).toBeDisabled()
    expect(screen.getByLabelText('Label api')).toBeInTheDocument()
    await field.user.click(field.editLabels())

    expect(field.queryPicker()).not.toBeInTheDocument()
    expect(field.fake.calls('listLabels')).toBe(0)
  })

  // tests.md: web-labels-ui A64
  it('names a chip "Label {name}"', () => {
    renderLabelsField({ labels: [named('api')] })

    expect(screen.getByLabelText('Label api')).toBeInTheDocument()
  })
})

describe('Label picker', () => {
  // tests.md: web-labels-ui A44
  it('is a popover with search, the labels and the footer on wide layouts', async () => {
    const field = renderLabelsField({ layout: 'wide' })

    await openPickerAndWait(field)

    const picker = field.picker()
    expect(searchField(picker)).toHaveAttribute('placeholder', 'Find a label')
    expect(within(picker).getAllByRole('checkbox')).toHaveLength(7)
    expect(
      within(picker).getByText('Labels are shared across boards'),
    ).toBeInTheDocument()
    expect(button(picker, 'Manage labels')).toBeInTheDocument()
    expect(
      within(picker).queryByRole('button', { name: 'Done' }),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A45
  it('is a bottom sheet with a title and Done on phone', async () => {
    const field = renderLabelsField({ layout: 'phone' })

    await openPickerAndWait(field)

    const picker = field.picker()
    expect(within(picker).getAllByText('Labels').length).toBeGreaterThan(0)
    expect(button(picker, 'Manage labels')).toBeInTheDocument()
    expect(searchField(picker)).toBeInTheDocument()
    expect(within(picker).getAllByRole('checkbox')).toHaveLength(7)
    expect(button(picker, 'Done')).toBeInTheDocument()
    expect(
      within(picker).queryByText('Labels are shared across boards'),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A46
  it('changes the selection at once when a label is checked', async () => {
    const field = renderLabelsField({ labels: [named('api')] })
    await openPickerAndWait(field)

    await field.user.click(
      within(field.picker()).getByRole('checkbox', { name: 'bug' }),
    )

    const last = field.onChange.mock.lastCall?.[0] ?? []
    expect(last).toHaveLength(2)
    expect(last).toEqual(expect.arrayContaining([named('api'), named('bug')]))
    expect(field.picker()).toBeInTheDocument()
    expect(field.chipNames()).toEqual(['Label api', 'Label bug'])
    expect(
      within(field.picker()).getByRole('checkbox', { name: 'bug' }),
    ).toBeChecked()
  })

  // tests.md: web-labels-ui A47
  it('only closes the sheet on Done', async () => {
    const field = renderLabelsField({ layout: 'phone', labels: [] })
    await openPickerAndWait(field)

    await field.user.click(
      within(field.picker()).getByRole('checkbox', { name: 'bug' }),
    )
    await field.user.click(button(field.picker(), 'Done'))

    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    expect(field.chipNames()).toEqual(['Label bug'])
    expect(field.onChange).toHaveBeenCalledOnce()
  })

  // tests.md: web-labels-ui A48
  it('only closes the popover on an outside click', async () => {
    const field = renderLabelsField({ layout: 'wide', labels: [named('api')] })
    await openPickerAndWait(field)

    await field.user.click(
      within(field.picker()).getByRole('checkbox', { name: 'api' }),
    )
    await field.user.click(document.body)

    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    expect(screen.getByText('No labels')).toBeInTheDocument()
    expect(field.onChange).toHaveBeenCalledExactlyOnceWith([])
  })

  // tests.md: web-labels-ui A49
  it('shows skeleton option rows on the first open', async () => {
    const field = renderLabelsField()
    const release = field.fake.holdNext('listLabels')

    await openPicker(field)

    expect(field.picker().querySelector('[aria-busy="true"]')).not.toBeNull()
    expect(within(field.picker()).queryAllByRole('checkbox')).toHaveLength(0)
    expect(
      within(field.picker()).queryByText('You don’t have any labels yet'),
    ).not.toBeInTheDocument()
    await act(async () => release())
    await waitFor(() => expect(field.optionNames()).toHaveLength(7))
  })

  // tests.md: web-labels-ui A50
  it('shows the cached labels at once on the next open, then the reloaded ones', async () => {
    const field = renderLabelsField()
    await openPickerAndWait(field)
    await field.user.keyboard('{Escape}')
    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    field.fake.reset([...sampleLabels, label('zeta')])
    const release = field.fake.holdNext('listLabels')

    await openPicker(field)

    expect(field.optionNames()).toEqual(sampleNames)
    expect(field.picker().querySelector('[aria-busy="true"]')).toBeNull()
    await act(async () => release())
    expect(
      await within(field.picker()).findByRole('checkbox', { name: 'zeta' }),
    ).toBeInTheDocument()
    expect(field.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui A51
  it('shows a label created on the Labels page from the shared cache', async () => {
    const page = renderLabelsPage({ stored: withoutInfra, field: {} })
    await page.loaded()
    const dialog = await page.openNew()
    await page.user.type(page.nameField(), 'infra')
    await page.user.click(button(dialog, 'Create label'))
    await waitFor(() => expect(page.rowNames()).toContain('infra'))
    page.fake.holdNext('listLabels')

    await page.user.click(screen.getByRole('button', { name: 'Edit labels' }))

    expect(
      await within(page.picker()).findByRole('checkbox', { name: 'infra' }),
    ).toBeInTheDocument()
    expect(page.fake.calls('listLabels')).toBe(2)
  })

  // tests.md: web-labels-ui A52
  it('shows the picker load error with a straight apostrophe and loads again on Try again', async () => {
    const field = renderLabelsField({
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })

    await openPicker(field)

    expect(
      await within(field.picker()).findByText("Couldn't load your labels"),
    ).toBeInTheDocument()
    expect(
      within(field.picker()).queryByText('Couldn’t load your labels'),
    ).not.toBeInTheDocument()
    await field.user.click(button(field.picker(), 'Try again'))
    await waitFor(() => expect(field.optionNames()).toHaveLength(7))
  })

  // tests.md: web-labels-ui A53
  it('keeps the cached labels when a reload fails', async () => {
    const field = renderLabelsField()
    await openPickerAndWait(field)
    await field.user.keyboard('{Escape}')
    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    field.fake.failNext('listLabels', { kind: 'other' })

    await openPicker(field)
    await waitFor(() => expect(field.fake.calls('listLabels')).toBe(2))
    await settle()

    expect(field.optionNames()).toEqual(sampleNames)
    expect(
      within(field.picker()).queryByText(/Couldn.t load your labels/),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A54
  it('drops selected labels that a successful load no longer has', async () => {
    const api = named('api')
    const old = label('old', 'olive')
    const field = renderLabelsField({ labels: [api, old] })

    await openPicker(field)

    await waitFor(() => expect(field.onChange).toHaveBeenCalledOnce())
    const received = field.onChange.mock.calls[0]?.[0] ?? []
    expect(received).toHaveLength(1)
    expect(received[0]).toBe(api)
    await waitFor(() => expect(field.chipNames()).toEqual(['Label api']))
  })

  // tests.md: web-labels-ui A55
  it('keeps the selection when the load fails', async () => {
    const field = renderLabelsField({
      labels: [label('old', 'olive')],
      prepare: (fake) => fake.failNext('listLabels', { kind: 'other' }),
    })

    await openPicker(field)
    await within(field.picker()).findByText("Couldn't load your labels")
    await settle()

    expect(field.onChange).not.toHaveBeenCalled()
    expect(field.chipNames()).toEqual(['Label old'])
  })

  // tests.md: web-labels-ui A56
  it('matches the search ignoring case anywhere in the name', async () => {
    const field = renderLabelsField({
      stored: [label('api'), label('Bug'), label('debug')],
    })
    await openPickerAndWait(field, 3)

    await field.user.type(searchField(field.picker()), 'BUG')

    expect(field.optionNames()).toEqual(['Bug', 'debug'])
  })

  // tests.md: web-labels-ui A57
  it('trims the search', async () => {
    const field = renderLabelsField({ stored: [label('api'), label('Bug')] })
    await openPickerAndWait(field, 2)

    await field.user.type(searchField(field.picker()), '  bug ')

    expect(field.optionNames()).toEqual(['Bug'])
  })

  // tests.md: web-labels-ui A58
  it('shows every label for a search of only spaces', async () => {
    const field = renderLabelsField()
    await openPickerAndWait(field)

    await field.user.type(searchField(field.picker()), '   ')

    expect(field.optionNames()).toEqual(sampleNames)
    expect(
      within(field.picker()).queryByText(/No labels match/),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A59
  it('quotes the trimmed search when nothing matches', async () => {
    const field = renderLabelsField()
    await openPickerAndWait(field)

    await field.user.type(searchField(field.picker()), ' zzz ')

    expect(
      within(field.picker()).getByText('No labels match “zzz”.'),
    ).toBeInTheDocument()
    expect(field.optionNames()).toEqual([])
  })

  // tests.md: web-labels-ui A74
  it('finds a composed name from a decomposed search', async () => {
    const field = renderLabelsField({
      stored: [label('api'), label('Café')],
    })
    await openPickerAndWait(field, 2)

    await field.user.click(searchField(field.picker()))
    await field.user.paste('café')

    expect(field.optionNames()).toEqual(['Café'])
  })

  // tests.md: web-labels-ui A60
  it('shows the no-labels state without a search field when there are no labels', async () => {
    const field = renderLabelsField({ stored: [], labels: [] })

    await openPicker(field)

    const picker = field.picker()
    expect(
      await within(picker).findByText('You don’t have any labels yet'),
    ).toBeInTheDocument()
    expect(
      within(picker).getByText(
        'Create labels on the Labels page, then come back to add them to this card.',
      ),
    ).toBeInTheDocument()
    expect(button(picker, 'Go to Labels')).toBeInTheDocument()
    expect(
      within(picker).queryByRole('textbox', { name: 'Find a label' }),
    ).not.toBeInTheDocument()
  })

  // tests.md: web-labels-ui A61
  it('closes and asks the host to open the Labels page from Manage labels', async () => {
    const field = renderLabelsField({ layout: 'wide' })
    await openPickerAndWait(field)

    await field.user.click(button(field.picker(), 'Manage labels'))

    await waitFor(() => expect(field.queryPicker()).not.toBeInTheDocument())
    expect(field.onManageLabels).toHaveBeenCalledOnce()
    expect(field.fake.calls('createLabel')).toBe(0)
  })
})
