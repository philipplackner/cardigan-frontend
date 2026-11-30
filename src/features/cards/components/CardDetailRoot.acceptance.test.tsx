import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  expectClosedWith,
  expectStillOpen,
  expectUnavailable,
  renderCardDetail,
  settle,
  track,
  type CardDetailRender,
} from '../testing/renderCardDetail'
import {
  sampleBoardId,
  sampleCard,
  sampleCardLabels,
} from '../testing/sampleCards'

const SAVE_FAILED =
  'Couldn’t save CRD-109. Check your connection and try again.'
const DELETE_FAILED =
  'Couldn’t delete CRD-109. Check your connection and try again.'
const GONE = 'This card no longer exists.'
const LOAD_ERROR = 'Couldn’t load this card'
const PHONE_CONTEXT = 'In progress · Cardigan v1'
const FIELD_MESSAGES = [
  'Enter a title.',
  'Use at most 200 characters.',
  'Use a single line without control characters.',
  'Use at most 10,000 characters.',
  'Remove control characters.',
]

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

/** Pins "now" to a Berlin wall-clock time. Only `Date` is faked, so timers keep running. */
function setNow(isoUtc: string) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(isoUtc))
}

afterEach(() => {
  layoutStyle?.remove()
  layoutStyle = null
  vi.useRealTimers()
})

const discardDialog = () =>
  screen.queryByRole('dialog', { name: 'Discard changes?' })
const deleteDialog = () =>
  screen.queryByRole('dialog', { name: 'Delete card CRD-109?' })
const inDialog = (dialog: HTMLElement | null, name: string) =>
  within(dialog!).getByRole('button', { name })

async function loadedCard(
  options: Parameters<typeof renderCardDetail>[0] = {},
) {
  const view = renderCardDetail(options)
  await view.loaded()
  return view
}

async function changeTitle(view: CardDetailRender, title = 'Fix login') {
  await view.user.clear(view.titleField())
  await view.user.type(view.titleField(), title)
}

async function pasteInto(
  view: CardDetailRender,
  field: HTMLElement,
  text: string,
) {
  await view.user.clear(field)
  await view.user.paste(text)
}

async function confirmDelete(view: CardDetailRender) {
  await view.user.click(view.deleteButton())
  await view.user.click(inDialog(deleteDialog(), 'Delete card'))
}

function beforeUnloadPrevented() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

function expectNoToast() {
  expect(screen.queryByText(/Couldn’t/)).toBeNull()
  expect(screen.queryByText(/no longer exists/)).toBeNull()
}

function expectEnabled(element: HTMLElement) {
  expect(element).toBeEnabled()
  expect(element).not.toHaveAttribute('aria-disabled', 'true')
}

const listedLabels = () =>
  within(screen.getByRole('group', { name: 'Labels' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

describe('card detail (acceptance)', () => {
  describe('presentation', () => {
    // tests.md: web-card-detail-ui A01
    it('shows the display ID, the column and the close button on desktop', async () => {
      applyLayout('wide')
      await loadedCard()

      expect(screen.getByText('CRD-109')).toBeVisible()
      expect(screen.getByText('in In progress')).toBeVisible()
      expect(screen.getByRole('button', { name: 'Close card' })).toBeVisible()
      expect(screen.getByText(PHONE_CONTEXT)).not.toBeVisible()
    })

    // tests.md: web-card-detail-ui A02
    it('shows the display ID and the body line on phones and hides the inline context', async () => {
      applyLayout('phone')
      const view = await loadedCard()

      expect(screen.getByText('CRD-109')).toBeVisible()
      const phoneLine = view.panel().getByText(PHONE_CONTEXT)
      expect(phoneLine).toBeVisible()
      expect(
        phoneLine.compareDocumentPosition(view.titleField()) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
      expect(screen.getByText('in In progress')).not.toBeVisible()
    })
  })

  describe('loading', () => {
    // tests.md: web-card-detail-ui A03
    it('shows the loading status with only Cancel and close, and no Labels field', async () => {
      renderCardDetail({
        prepare: (fake) => {
          fake.holdNext('loadCard')
        },
      })

      const status = await screen.findByRole('status', { name: 'Loading card' })
      expect(status).toHaveAttribute('aria-busy', 'true')
      expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull()
      expect(screen.queryByRole('textbox', { name: 'Description' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
      expect(
        screen.queryByRole('button', { name: 'Delete card CRD-109' }),
      ).toBeNull()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Close card' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Manage labels' })).toBeNull()
    })

    // tests.md: web-card-detail-ui A04
    it('loads the card again with Try again after a failed load', async () => {
      const view = renderCardDetail({
        prepare: (fake) => fake.failNext('loadCard', { kind: 'other' }),
      })

      await screen.findByRole('heading', { name: LOAD_ERROR })
      expect(
        screen.getByText('Check your connection and try again.'),
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
      expect(
        screen.queryByRole('button', { name: 'Delete card CRD-109' }),
      ).toBeNull()
      expect(screen.queryByRole('button', { name: 'Manage labels' })).toBeNull()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()

      await view.user.click(screen.getByRole('button', { name: 'Try again' }))

      expect(await view.loaded()).toHaveValue(sampleCard.title)
      expect(screen.queryByRole('heading', { name: LOAD_ERROR })).toBeNull()
      expect(view.fake.calls('loadCard')).toHaveLength(2)
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A34
    it('loads the card by board and card ID', async () => {
      const view = await loadedCard()

      expect(view.fake.calls('loadCard')).toEqual([
        [sampleBoardId, sampleCard.id],
      ])
    })

    // tests.md: web-card-detail-ui A35
    it('closes with a toast when the card is gone on open', async () => {
      const unknownId = '40000000-0000-4000-8000-000000000999'
      const view = renderCardDetail({ cardId: unknownId })

      expect(await screen.findByText(GONE)).toBeInTheDocument()
      await waitFor(() => expect(view.onGone).toHaveBeenCalledWith(unknownId))
      expectClosedWith(view, 'onGone')
      expect(screen.queryByText(LOAD_ERROR)).toBeNull()
    })

    // tests.md: web-card-detail-ui A48
    describe.each([
      [
        'while the card loads',
        {
          prepare: (fake: CardDetailRender['fake']) => {
            fake.holdNext('loadCard')
          },
          ready: () => screen.findByRole('status', { name: 'Loading card' }),
        },
      ],
      [
        'after a failed load',
        {
          prepare: (fake: CardDetailRender['fake']) =>
            fake.failNext('loadCard', { kind: 'other' }),
          ready: () => screen.findByRole('heading', { name: LOAD_ERROR }),
        },
      ],
    ])('%s', (_, { prepare, ready }) => {
      it.each([
        [
          'Close card',
          (view: CardDetailRender) => view.user.click(view.closeButton()),
        ],
        [
          'Escape inside the card detail',
          async (view: CardDetailRender) => {
            act(() => view.closeButton().focus())
            await view.user.keyboard('{Escape}')
          },
        ],
        [
          'Cancel',
          (view: CardDetailRender) =>
            view.user.click(screen.getByRole('button', { name: 'Cancel' })),
        ],
      ])('leaves at once on %s', async (__, trigger) => {
        const view = renderCardDetail({ prepare })
        await ready()

        await trigger(view)

        await waitFor(() => expect(view.onClose).toHaveBeenCalled())
        expectClosedWith(view, 'onClose')
        expect(discardDialog()).toBeNull()
      })
    })
  })

  describe('fields', () => {
    // tests.md: web-card-detail-ui A36
    it('shows the named fields, the hint, the labels, the times and the close button', async () => {
      const view = await loadedCard()

      expect(view.titleField()).toHaveValue(sampleCard.title)
      expect(view.descriptionField()).toHaveValue(sampleCard.description)
      expect(screen.getByText('Plain text')).toBeInTheDocument()
      expect(screen.getByText('Label api')).toBeInTheDocument()
      expect(screen.getByText('Label mobile')).toBeInTheDocument()
      expect(screen.getByText(/^Created /)).toBeInTheDocument()
      expect(screen.getByText(/^Updated /)).toBeInTheDocument()
      expect(
        screen.getByRole('button', { name: 'Close card' }),
      ).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A06
    it.each(['**bold**', '<b>x</b>'])(
      'keeps the description %s as literal text',
      async (description) => {
        const view = await loadedCard({
          cards: [{ ...sampleCard, description }],
        })

        expect(view.descriptionField()).toHaveValue(description)
        expect(
          screen.getByTestId('card-detail').querySelector('strong, b'),
        ).toBeNull()
      },
    )

    // tests.md: web-card-detail-ui A33
    it('names the delete button with the display ID', async () => {
      const view = await loadedCard()

      expect(view.deleteButton().textContent).toBe('Delete')
    })
  })

  describe('timestamps', () => {
    // tests.md: web-card-detail-ui A07
    it('shows an older date in full, in local time', async () => {
      setNow('2026-11-30T11:00:00Z')
      await loadedCard({
        cards: [{ ...sampleCard, createdAt: new Date('2026-10-12T12:03:00Z') }],
      })

      expect(
        screen.getByText('Created Oct 12, 2026, 14:03'),
      ).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A08
    it('uses yesterday and today on both lines', async () => {
      setNow('2026-11-30T11:00:00Z')
      await loadedCard({
        cards: [
          {
            ...sampleCard,
            createdAt: new Date('2026-11-29T08:15:00Z'),
            updatedAt: new Date('2026-11-30T10:20:00Z'),
          },
        ],
      })

      expect(screen.getByText('Created yesterday, 09:15')).toBeInTheDocument()
      expect(screen.getByText('Updated today, 11:20')).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A49
    it('uses the full date for a future day', async () => {
      setNow('2026-11-30T11:00:00Z')
      await loadedCard({
        cards: [{ ...sampleCard, updatedAt: new Date('2026-12-02T07:00:00Z') }],
      })

      expect(screen.getByText('Updated Dec 2, 2026, 08:00')).toBeInTheDocument()
    })
  })

  describe('draft', () => {
    // tests.md: web-card-detail-ui A09
    it('reads Save changes after typing in the description', async () => {
      const view = await loadedCard()
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()

      await view.user.type(view.descriptionField(), ' more')

      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
    })

    // tests.md: web-card-detail-ui A10
    it('reads Save again after undoing a title change', async () => {
      const view = await loadedCard()

      await view.user.type(view.titleField(), ' x')
      await view.user.keyboard('{Backspace}{Backspace}')

      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A11
    it('does not count trailing spaces as a change', async () => {
      const view = await loadedCard()

      await view.user.type(view.titleField(), '  ')

      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A12
    it('puts the labels the field hands back into the draft without saving', async () => {
      const view = await loadedCard()

      await view.user.click(screen.getByRole('button', { name: 'Toggle web' }))

      expect(listedLabels()).toEqual(['Label api', 'Label mobile', 'Label web'])
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeInTheDocument()
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A13
    it('reverts label changes on Cancel and Discard', async () => {
      const view = await loadedCard()
      await view.user.click(screen.getByRole('button', { name: 'Toggle web' }))

      await view.user.click(screen.getByRole('button', { name: 'Cancel' }))
      await view.user.click(
        inDialog(await screen.findByRole('dialog'), 'Discard'),
      )

      await waitFor(() => expect(view.onClose).toHaveBeenCalled())
      expectClosedWith(view, 'onClose')
      expect(view.fake.calls('updateCard')).toEqual([])
      expect(
        view.fake.stored(sampleCard.id)?.labels.map((label) => label.name),
      ).toEqual(['api', 'mobile'])
    })

    // tests.md: web-card-detail-ui A37
    it('counts a dropped label as a change and saves the remaining set', async () => {
      const view = await loadedCard()

      await view.user.click(screen.getByRole('button', { name: 'Drop mobile' }))
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeInTheDocument()
      await view.user.click(
        screen.getByRole('button', { name: 'Save changes' }),
      )

      await waitFor(() => expect(view.fake.calls('updateCard')).toHaveLength(1))
      const update = view.fake.calls('updateCard')[0]?.[2] as {
        labelIds: string[]
      }
      expect(update.labelIds).toEqual([sampleCardLabels.api.id])
    })
  })

  describe('validation', () => {
    // tests.md: web-card-detail-ui A14
    it('shows Enter a title. for an empty title and sends nothing', async () => {
      const view = await loadedCard()

      await view.user.clear(view.titleField())
      await view.user.click(view.saveButton())

      expect(await screen.findByText('Enter a title.')).toBeInTheDocument()
      expect(view.titleField()).toHaveAttribute('aria-invalid', 'true')
      expect(view.titleField()).toHaveAccessibleDescription(
        expect.stringContaining('Enter a title.'),
      )
      expect(view.fake.calls('updateCard')).toEqual([])
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A15
    it('rejects a pasted line break in the title', async () => {
      const view = await loadedCard()

      await pasteInto(view, view.titleField(), 'Fix\nlogin')
      await view.user.click(view.saveButton())

      const message = 'Use a single line without control characters.'
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(view.titleField()).toHaveAccessibleDescription(
        expect.stringContaining(message),
      )
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A16
    it('neither saves nor breaks the line on Enter in the title', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      await view.user.keyboard('{Enter}')
      await settle()

      expect(view.titleField()).toHaveValue('Fix login')
      expect(view.fake.calls('updateCard')).toEqual([])
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A38
    it('rejects a title of 201 characters', async () => {
      const view = await loadedCard()

      await pasteInto(view, view.titleField(), 'a'.repeat(201))
      await view.user.click(view.saveButton())

      const message = 'Use at most 200 characters.'
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(view.titleField()).toHaveAccessibleDescription(
        expect.stringContaining(message),
      )
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A17
    it('rejects a description over 10,000 characters with a formatted limit', async () => {
      const view = await loadedCard()

      await pasteInto(view, view.descriptionField(), 'a'.repeat(10001))
      await view.user.click(view.saveButton())

      const message = 'Use at most 10,000 characters.'
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(view.descriptionField()).toHaveAccessibleDescription(
        expect.stringContaining(message),
      )
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A39
    it('rejects a control character in the description', async () => {
      const view = await loadedCard()

      await pasteInto(view, view.descriptionField(), 'a\u0000b')
      await view.user.click(view.saveButton())

      const message = 'Remove control characters.'
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(view.descriptionField()).toHaveAccessibleDescription(
        expect.stringContaining(message),
      )
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A18
    it('allows and saves paragraphs in the description', async () => {
      const view = await loadedCard()

      await pasteInto(view, view.descriptionField(), 'One\n\nTwo\n\nThree')
      await view.user.click(view.saveButton())

      await waitFor(() => expect(view.onSaved).toHaveBeenCalledTimes(1))
      for (const message of FIELD_MESSAGES) {
        expect(screen.queryByText(message)).toBeNull()
      }
      expect(view.fake.stored(sampleCard.id)?.description).toBe(
        'One\n\nTwo\n\nThree',
      )
    })

    // tests.md: web-card-detail-ui A19
    it('clears the error while typing and enables Save again', async () => {
      const view = await loadedCard()
      await view.user.clear(view.titleField())
      await view.user.click(view.saveButton())
      await screen.findByText('Enter a title.')
      expectUnavailable(view.saveButton())

      await view.user.type(view.titleField(), 'Fix login')

      expect(screen.queryByText('Enter a title.')).toBeNull()
      expectEnabled(screen.getByRole('button', { name: 'Save changes' }))
    })

    // tests.md: web-card-detail-ui A20
    it('shows no error before the first Save', async () => {
      const view = await loadedCard()

      await view.user.clear(view.titleField())

      expect(screen.queryByText('Enter a title.')).toBeNull()
      expect(view.titleField()).not.toHaveAttribute('aria-invalid', 'true')
      expectEnabled(screen.getByRole('button', { name: 'Save changes' }))
    })
  })

  describe('saving', () => {
    // tests.md: web-card-detail-ui A21
    it('closes and hands the stored card to the host after a successful save', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      await view.user.click(view.saveButton())

      await waitFor(() => expect(view.onSaved).toHaveBeenCalled())
      expectClosedWith(view, 'onSaved')
      const saved = view.onSaved.mock.calls[0]?.[0]
      expect(saved?.title).toBe('Fix login')
      expect(saved).toEqual(view.fake.stored(sampleCard.id))
      expectNoToast()
    })

    // tests.md: web-card-detail-ui A22
    it('closes without a request on Save without changes', async () => {
      const view = await loadedCard()

      await view.user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(view.onClose).toHaveBeenCalled())
      expectClosedWith(view, 'onClose')
      expect(view.fake.calls('updateCard')).toEqual([])
    })

    // tests.md: web-card-detail-ui A40
    it('sends the normalized text and the label IDs in one update', async () => {
      const view = await loadedCard()
      await changeTitle(view, '  Fix login  ')
      await pasteInto(view, view.descriptionField(), 'a\r\nb  ')

      await view.user.click(view.saveButton())

      await waitFor(() => expect(view.onSaved).toHaveBeenCalled())
      const calls = view.fake.calls('updateCard')
      expect(calls).toHaveLength(1)
      expect(calls[0]).toEqual([
        sampleBoardId,
        sampleCard.id,
        {
          title: 'Fix login',
          description: 'a\nb',
          labelIds: expect.any(Array),
        },
      ])
      const { labelIds } = calls[0]?.[2] as { labelIds: string[] }
      expect([...labelIds].sort()).toEqual(
        [sampleCardLabels.api.id, sampleCardLabels.mobile.id].sort(),
      )
    })

    // tests.md: web-card-detail-ui A41
    it('locks the form and shows Saving… while saving', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      const release = view.fake.holdNext('updateCard')

      await view.user.click(view.saveButton())
      const saving = await screen.findByRole('button', { name: 'Saving…' })
      await view.user.click(saving)
      await view.user.keyboard('{Escape}')
      await settle()

      expectUnavailable(screen.getByRole('button', { name: 'Saving…' }))
      expect(view.titleField()).toBeDisabled()
      expect(view.descriptionField()).toBeDisabled()
      expectUnavailable(view.deleteButton())
      expectUnavailable(screen.getByRole('button', { name: 'Cancel' }))
      expectUnavailable(view.closeButton())
      expect(view.labelsFieldProps()?.disabled).toBe(true)
      expect(screen.getByRole('button', { name: 'Toggle web' })).toBeDisabled()
      expect(view.fake.calls('updateCard')).toHaveLength(1)
      expect(screen.queryByRole('dialog')).toBeNull()
      expectStillOpen(view)

      await act(async () => release())

      await waitFor(() => expect(view.onSaved).toHaveBeenCalled())
      expectClosedWith(view, 'onSaved')
    })

    // tests.md: web-card-detail-ui A23
    it('keeps the edits and shows a toast when the save fails', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      view.fake.failNext('updateCard', { kind: 'other' })

      await view.user.click(view.saveButton())

      expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument()
      expect(view.titleField()).toHaveValue('Fix login')
      expect(view.titleField()).toBeEnabled()
      expectEnabled(screen.getByRole('button', { name: 'Save changes' }))
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A05
    it('closes with a toast when the card is gone on save', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      view.fake.removeCard(sampleCard.id)

      await view.user.click(view.saveButton())

      expect(await screen.findByText(GONE)).toBeInTheDocument()
      await waitFor(() =>
        expect(view.onGone).toHaveBeenCalledWith(sampleCard.id),
      )
      expectClosedWith(view, 'onGone')
      expect(screen.queryByText(/Couldn’t save/)).toBeNull()
    })
  })

  describe('field errors from the server', () => {
    // tests.md: web-card-detail-ui A42
    it.each([
      [{ field: 'title', code: 'REQUIRED' }, 'Enter a title.'],
      [
        { field: 'description', code: 'INVALID_CHARACTER' },
        'Remove control characters.',
      ],
      [
        { field: 'title', code: 'INVALID_CHARACTER' },
        'Use a single line without control characters.',
      ],
      [
        { field: 'description', code: 'TOO_LONG' },
        'Use at most 10,000 characters.',
      ],
      [
        { field: 'title', code: 'TOO_LONG', max: 150 },
        'Use at most 150 characters.',
      ],
    ] as const)(
      'shows %j as %s under its field',
      async (fieldError, message) => {
        const view = await loadedCard()
        await changeTitle(view)
        view.fake.failNext('updateCard', {
          kind: 'invalid',
          fields: [fieldError],
        })

        await view.user.click(view.saveButton())

        expect(await screen.findByText(message)).toBeInTheDocument()
        const [field, other] =
          fieldError.field === 'title'
            ? [view.titleField(), view.descriptionField()]
            : [view.descriptionField(), view.titleField()]
        expect(field).toHaveAccessibleDescription(
          expect.stringContaining(message),
        )
        expect(other).not.toHaveAccessibleDescription(
          expect.stringContaining(message),
        )
        expect(screen.queryByText(/undefined/)).toBeNull()
        expect(screen.queryByText(/Couldn’t save/)).toBeNull()
        expect(view.titleField()).toHaveValue('Fix login')
        expectStillOpen(view)
      },
    )

    // tests.md: web-card-detail-ui A51
    it('shows a server title error and disables Save', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      view.fake.failNext('updateCard', {
        kind: 'invalid',
        fields: [{ field: 'title', code: 'TOO_LONG', max: 200 }],
      })

      await view.user.click(view.saveButton())

      const message = 'Use at most 200 characters.'
      expect(await screen.findByText(message)).toBeInTheDocument()
      expect(view.titleField()).toHaveAccessibleDescription(
        expect.stringContaining(message),
      )
      expect(view.titleField()).toHaveAttribute('aria-invalid', 'true')
      expectUnavailable(screen.getByRole('button', { name: 'Save changes' }))
    })

    // tests.md: web-card-detail-ui A52
    it('clears a server error only on a change to its own field', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      view.fake.failNext('updateCard', {
        kind: 'invalid',
        fields: [{ field: 'title', code: 'TOO_LONG', max: 200 }],
      })
      await view.user.click(view.saveButton())
      const message = 'Use at most 200 characters.'
      await screen.findByText(message)

      await view.user.type(view.descriptionField(), '!')
      expect(screen.getByText(message)).toBeInTheDocument()

      await view.user.type(view.titleField(), 'x')
      expect(screen.queryByText(message)).toBeNull()
      expectEnabled(screen.getByRole('button', { name: 'Save changes' }))

      await view.user.clear(view.titleField())
      expect(screen.getByText('Enter a title.')).toBeInTheDocument()
    })

    // tests.md: web-card-detail-ui A53
    it.each([
      [
        'only an unknown code',
        [{ field: 'title', code: 'SOMETHING_NEW' }],
        null,
      ],
      [
        'a known and an unknown code',
        [
          { field: 'title', code: 'REQUIRED' },
          { field: 'description', code: 'SOMETHING_NEW' },
        ],
        'Enter a title.',
      ],
    ] as const)(
      'also shows the save failed toast for %s',
      async (_, fields, titleMessage) => {
        const view = await loadedCard()
        await changeTitle(view)
        view.fake.failNext('updateCard', {
          kind: 'invalid',
          fields: [...fields],
        })

        await view.user.click(view.saveButton())

        expect(await screen.findByText(SAVE_FAILED)).toBeInTheDocument()
        if (titleMessage) {
          expect(view.titleField()).toHaveAccessibleDescription(
            expect.stringContaining(titleMessage),
          )
        } else {
          for (const message of FIELD_MESSAGES) {
            expect(screen.queryByText(message)).toBeNull()
          }
        }
        expect(view.titleField()).toHaveValue('Fix login')
        expectStillOpen(view)
      },
    )
  })

  describe('discarding unsaved changes', () => {
    // tests.md: web-card-detail-ui A24
    it('asks to discard when closing with changes', async () => {
      const view = await loadedCard()
      await view.user.type(view.descriptionField(), ' more')

      await view.user.click(view.closeButton())

      const dialog = await screen.findByRole('dialog', {
        name: 'Discard changes?',
      })
      expect(
        within(dialog).getByText('Your changes to CRD-109 haven’t been saved.'),
      ).toBeInTheDocument()
      expect(inDialog(dialog, 'Keep editing')).toBeInTheDocument()
      expect(inDialog(dialog, 'Discard')).toBeInTheDocument()
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A25
    it('keeps the draft on Keep editing', async () => {
      const view = await loadedCard()
      await view.user.clear(view.descriptionField())
      await view.user.type(view.descriptionField(), 'New text')
      await view.user.click(view.closeButton())

      await view.user.click(inDialog(discardDialog(), 'Keep editing'))

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(view.descriptionField()).toHaveValue('New text')
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A43
    it('keeps editing on Escape in the discard dialog', async () => {
      const view = await loadedCard()
      await view.user.type(view.descriptionField(), ' more')
      await view.user.click(view.closeButton())
      await screen.findByRole('dialog', { name: 'Discard changes?' })

      await view.user.keyboard('{Escape}')
      await settle()

      expect(screen.queryByRole('dialog')).toBeNull()
      expect(view.descriptionField()).toHaveValue(
        `${sampleCard.description} more`,
      )
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A26
    it('lets the host leave after Discard on a leave request', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      const answer = track(view.requestLeave())
      const dialog = await screen.findByRole('dialog', {
        name: 'Discard changes?',
      })
      await settle()
      expect(answer.settled).toBe(false)
      await view.user.click(inDialog(dialog, 'Discard'))

      await waitFor(() => expect(answer.settled).toBe(true))
      expect(answer.value).toBe(true)
      expect(view.onClose).not.toHaveBeenCalled()
    })

    // tests.md: web-card-detail-ui A44
    it.each([
      [
        'Keep editing',
        (view: CardDetailRender) =>
          view.user.click(inDialog(discardDialog(), 'Keep editing')),
      ],
      ['Escape', (view: CardDetailRender) => view.user.keyboard('{Escape}')],
    ])('refuses a leave request on %s', async (_, choose) => {
      const view = await loadedCard()
      await changeTitle(view)

      const answer = view.requestLeave()
      await screen.findByRole('dialog', { name: 'Discard changes?' })
      await choose(view)

      await expect(answer).resolves.toBe(false)
      expect(view.titleField()).toHaveValue('Fix login')
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A27
    it('closes on Escape without asking when there are no changes', async () => {
      const view = await loadedCard()
      await waitFor(() => expect(view.titleField()).toHaveFocus())

      await view.user.keyboard('{Escape}')

      await waitFor(() => expect(view.onClose).toHaveBeenCalled())
      expect(discardDialog()).toBeNull()
      expectClosedWith(view, 'onClose')
    })

    // tests.md: web-card-detail-ui A45
    it('asks on an outside click with changes', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      await view.user.click(view.outside())

      expect(
        await screen.findByRole('dialog', { name: 'Discard changes?' }),
      ).toBeInTheDocument()
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A45
    it('closes on an outside click without changes', async () => {
      const view = await loadedCard()

      await view.user.click(view.outside())

      await waitFor(() => expect(view.onClose).toHaveBeenCalled())
      expectClosedWith(view, 'onClose')
    })

    // tests.md: web-card-detail-ui A28
    it('triggers the browser prompt on reload with changes', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      expect(beforeUnloadPrevented()).toBe(true)
    })

    // tests.md: web-card-detail-ui A46
    it('triggers the browser prompt only while there are changes', async () => {
      const view = await loadedCard()
      expect(beforeUnloadPrevented()).toBe(false)

      await view.user.type(view.titleField(), ' x')
      expect(beforeUnloadPrevented()).toBe(true)

      await view.user.keyboard('{Backspace}{Backspace}')
      expect(beforeUnloadPrevented()).toBe(false)
    })

    // tests.md: web-card-detail-ui A29
    it('leaves without asking on Manage labels', async () => {
      const view = await loadedCard()
      await changeTitle(view)

      await view.user.click(
        screen.getByRole('button', { name: 'Manage labels' }),
      )

      await waitFor(() => expect(view.onClose).toHaveBeenCalled())
      expectClosedWith(view, 'onClose')
      expect(discardDialog()).toBeNull()
      expect(view.fake.calls('updateCard')).toEqual([])
    })
  })

  describe('deleting', () => {
    // tests.md: web-card-detail-ui A30
    it('closes without a toast after a successful delete', async () => {
      const view = await loadedCard()

      await confirmDelete(view)

      await waitFor(() =>
        expect(view.onDeleted).toHaveBeenCalledWith(sampleCard.id),
      )
      expectClosedWith(view, 'onDeleted')
      expect(view.fake.stored(sampleCard.id)).toBeUndefined()
      expectNoToast()
    })

    // tests.md: web-card-detail-ui A31
    it('counts a card already gone as deleted', async () => {
      const view = await loadedCard()
      view.fake.removeCard(sampleCard.id)

      await confirmDelete(view)

      await waitFor(() => expect(view.onDeleted).toHaveBeenCalled())
      expectClosedWith(view, 'onDeleted')
      expectNoToast()
    })

    // tests.md: web-card-detail-ui A32
    it('keeps the dialog and shows a toast when the delete fails', async () => {
      const view = await loadedCard()
      view.fake.failNext('deleteCard', { kind: 'other' })

      await confirmDelete(view)

      expect(await screen.findByText(DELETE_FAILED)).toBeInTheDocument()
      expect(deleteDialog()).toBeInTheDocument()
      expectEnabled(inDialog(deleteDialog(), 'Delete card'))
      expectStillOpen(view)
    })

    // tests.md: web-card-detail-ui A47
    it('shows the dialog texts and cannot be dismissed while deleting', async () => {
      const view = await loadedCard()
      const release = view.fake.holdNext('deleteCard')

      await view.user.click(view.deleteButton())
      const dialog = await screen.findByRole('dialog', {
        name: 'Delete card CRD-109?',
      })
      expect(
        within(dialog).getByText(
          `“${sampleCard.title}” will be deleted. This can’t be undone.`,
        ),
      ).toBeInTheDocument()
      expect(inDialog(dialog, 'Cancel')).toBeInTheDocument()
      await view.user.click(inDialog(dialog, 'Delete card'))
      await waitFor(() => expect(view.fake.calls('deleteCard')).toHaveLength(1))
      await view.user.keyboard('{Escape}')
      await view.user.click(inDialog(deleteDialog(), 'Cancel'))
      await view.user.click(inDialog(deleteDialog(), 'Delete card'))
      await settle()

      expect(deleteDialog()).toBeInTheDocument()
      expectUnavailable(inDialog(deleteDialog(), 'Cancel'))
      expect(view.fake.calls('deleteCard')).toHaveLength(1)
      expectStillOpen(view)

      await act(async () => release())

      await waitFor(() => expect(view.onDeleted).toHaveBeenCalled())
      expectClosedWith(view, 'onDeleted')
    })

    // tests.md: web-card-detail-ui A50
    it('quotes the saved title, not the draft', async () => {
      const view = await loadedCard({
        cards: [{ ...sampleCard, title: 'Fix login' }],
      })
      await changeTitle(view, 'Fix logout')

      await view.user.click(view.deleteButton())

      const dialog = await screen.findByRole('dialog', {
        name: 'Delete card CRD-109?',
      })
      expect(
        within(dialog).getByText(
          '“Fix login” will be deleted. This can’t be undone.',
        ),
      ).toBeInTheDocument()
      expect(discardDialog()).toBeNull()
    })
  })
})
