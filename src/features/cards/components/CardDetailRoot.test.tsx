import { act, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import {
  createQueryClient,
  createTestQueryClient,
} from '@/core/api/queryClient'
import {
  expectClosedWith,
  expectStillOpen,
  renderCardDetail,
  settle,
  track,
  type CardDetailRender,
} from '../testing/renderCardDetail'
import { sampleCard } from '../testing/sampleCards'

const unknownCardId = '40000000-0000-4000-8000-000000000999'
const discardDialog = () =>
  screen.queryByRole('dialog', { name: 'Discard changes?' })
const deleteDialog = () =>
  screen.queryByRole('dialog', { name: 'Delete card CRD-109?' })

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

function beforeUnloadPrevented() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

const extraElements: HTMLElement[] = []

/** Adds an element with a button to the document outside the card detail, like a portal would. */
function addOutsideElement(build: (host: HTMLElement) => void) {
  const host = document.createElement('div')
  build(host)
  const button = document.createElement('button')
  button.type = 'button'
  button.textContent = 'Outside target'
  const slot = host.querySelector('[data-slot]') ?? host
  slot.append(button)
  document.body.append(host)
  extraElements.push(host)
  return button
}

afterEach(() => {
  for (const element of extraElements.splice(0)) element.remove()
})

describe('CardDetailRoot', () => {
  // tests.md: web-card-detail-ui C32
  it('does not retry a load that finds no card', async () => {
    const queryClient = createTestQueryClient()
    const defaults = queryClient.getDefaultOptions()
    queryClient.setDefaultOptions({
      ...defaults,
      queries: { ...defaults.queries, retry: 3, retryDelay: 0 },
    })
    const view = renderCardDetail({ cardId: unknownCardId, queryClient })

    await waitFor(() => expect(view.onGone).toHaveBeenCalled())

    expect(view.fake.calls('loadCard')).toHaveLength(1)
  })

  // tests.md: web-card-detail-ui C33
  it('treats invalid on load like any other load failure', async () => {
    const view = renderCardDetail({
      prepare: (fake) =>
        fake.failNext('loadCard', { kind: 'invalid', fields: [] }),
    })

    expect(
      await screen.findByRole('heading', { name: 'Couldn’t load this card' }),
    ).toBeInTheDocument()
    expect(view.onGone).not.toHaveBeenCalled()
  })

  // tests.md: web-card-detail-ui C33
  it('treats invalid on delete like any other delete failure', async () => {
    const view = await loadedCard()
    view.fake.failNext('deleteCard', { kind: 'invalid', fields: [] })

    await view.user.click(view.deleteButton())
    await view.user.click(
      within(deleteDialog()!).getByRole('button', { name: 'Delete card' }),
    )

    expect(
      await screen.findByText(
        'Couldn’t delete CRD-109. Check your connection and try again.',
      ),
    ).toBeInTheDocument()
    expect(deleteDialog()).toBeInTheDocument()
    expectStillOpen(view)
  })

  it('measures the timestamps against the time of the load that showed the card', async () => {
    let now = new Date('2026-12-02T11:00:00Z')
    const view = renderCardDetail({
      cards: [
        {
          ...sampleCard,
          createdAt: new Date('2026-11-29T08:15:00Z'),
          updatedAt: new Date('2026-11-30T10:20:00Z'),
        },
      ],
      clock: () => now,
      prepare: (fake) => fake.failNext('loadCard', { kind: 'other' }),
    })
    await screen.findByRole('heading', { name: 'Couldn’t load this card' })

    now = new Date('2026-11-30T11:00:00Z')
    await view.user.click(screen.getByRole('button', { name: 'Try again' }))
    await view.loaded()

    expect(screen.getByText('Created yesterday, 09:15')).toBeInTheDocument()
    expect(screen.getByText('Updated today, 11:20')).toBeInTheDocument()
  })

  describe('leave guard', () => {
    // tests.md: web-card-detail-ui C34
    it('allows leaving without changes and without asking', async () => {
      const view = await loadedCard()

      await expect(view.requestLeave()).resolves.toBe(true)
      expect(discardDialog()).toBeNull()
    })

    // tests.md: web-card-detail-ui C34
    it('allows leaving at once while the card loads', async () => {
      const view = renderCardDetail({
        prepare: (fake) => {
          fake.holdNext('loadCard')
        },
      })
      await screen.findByRole('status', { name: 'Loading card' })

      await expect(view.requestLeave()).resolves.toBe(true)
      expect(discardDialog()).toBeNull()
    })

    // tests.md: web-card-detail-ui C34
    it('allows leaving at once after a load failure', async () => {
      const view = renderCardDetail({
        prepare: (fake) => fake.failNext('loadCard', { kind: 'other' }),
      })
      await screen.findByRole('heading', { name: 'Couldn’t load this card' })

      await expect(view.requestLeave()).resolves.toBe(true)
      expect(discardDialog()).toBeNull()
    })

    // tests.md: web-card-detail-ui C34
    it('refuses leaving while saving, without asking', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      view.fake.holdNext('updateCard')
      await view.user.click(view.saveButton())
      await screen.findByRole('button', { name: 'Saving…' })

      await expect(view.requestLeave()).resolves.toBe(false)
      expect(discardDialog()).toBeNull()
    })

    // tests.md: web-card-detail-ui C34
    it('refuses leaving while deleting', async () => {
      const view = await loadedCard()
      view.fake.holdNext('deleteCard')
      await view.user.click(view.deleteButton())
      await view.user.click(
        within(deleteDialog()!).getByRole('button', { name: 'Delete card' }),
      )
      await waitFor(() => expect(view.fake.calls('deleteCard')).toHaveLength(1))

      await expect(view.requestLeave()).resolves.toBe(false)
    })

    // tests.md: web-card-detail-ui C46
    it('allows leaving with only the delete dialog open and no changes', async () => {
      const view = await loadedCard()
      await view.user.click(view.deleteButton())
      expect(deleteDialog()).toBeInTheDocument()

      await expect(view.requestLeave()).resolves.toBe(true)
    })

    // tests.md: web-card-detail-ui C46
    it('switches an open discard dialog to the leave request and answers every call on Discard', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      await view.user.click(view.closeButton())
      expect(discardDialog()).toBeInTheDocument()

      const first = track(view.requestLeave())
      const second = track(view.requestLeave())
      await settle()
      expect(first.settled).toBe(false)
      expect(second.settled).toBe(false)
      await view.user.click(
        within(discardDialog()!).getByRole('button', { name: 'Discard' }),
      )

      await waitFor(() => expect(first.settled && second.settled).toBe(true))
      expect(first.value).toBe(true)
      expect(second.value).toBe(true)
      expect(view.onClose).not.toHaveBeenCalled()
    })

    // tests.md: web-card-detail-ui C46
    it('answers every pending call with false on Keep editing', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      await view.user.click(view.closeButton())

      const first = track(view.requestLeave())
      const second = track(view.requestLeave())
      await view.user.click(
        within(discardDialog()!).getByRole('button', { name: 'Keep editing' }),
      )

      await waitFor(() => expect(first.settled && second.settled).toBe(true))
      expect(first.value).toBe(false)
      expect(second.value).toBe(false)
      expect(view.titleField()).toHaveValue('Fix login')
      expectStillOpen(view)
    })
  })

  describe('outside clicks and Escape', () => {
    // tests.md: web-card-detail-ui C35
    it.each([
      [
        'an element inside the card detail',
        (view: CardDetailRender) => view.titleField(),
      ],
      [
        'an element inside an open dialog in a portal',
        () =>
          addOutsideElement((host) => {
            const dialog = document.createElement('div')
            dialog.setAttribute('role', 'dialog')
            dialog.setAttribute('data-slot', '')
            host.append(dialog)
          }),
      ],
      [
        'an element inside Radix popper content',
        () =>
          addOutsideElement((host) => {
            const popper = document.createElement('div')
            popper.setAttribute('data-radix-popper-content-wrapper', '')
            popper.setAttribute('data-slot', '')
            host.append(popper)
          }),
      ],
      [
        'an element marked data-card-detail-ignore-outside',
        () =>
          addOutsideElement((host) => {
            const tile = document.createElement('div')
            tile.setAttribute('data-card-detail-ignore-outside', '')
            tile.setAttribute('data-slot', '')
            host.append(tile)
          }),
      ],
    ])('does not close on a pointer down on %s', async (_, target) => {
      const view = await loadedCard()

      await view.user.pointer({ keys: '[MouseLeft]', target: target(view) })
      await settle()

      expect(view.onClose).not.toHaveBeenCalled()
    })

    // tests.md: web-card-detail-ui C37
    it('ignores Escape while focus is outside the card detail', async () => {
      const view = await loadedCard()

      act(() => view.outside().focus())
      await view.user.keyboard('{Escape}')
      act(() => (document.activeElement as HTMLElement | null)?.blur())
      await view.user.keyboard('{Escape}')
      await settle()

      expect(view.onClose).not.toHaveBeenCalled()
    })

    // tests.md: web-card-detail-ui C38
    it('ignores an outside pointer down while saving', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      const release = view.fake.holdNext('updateCard')
      await view.user.click(view.saveButton())
      await screen.findByRole('button', { name: 'Saving…' })

      await view.user.click(view.outside())
      await settle()

      expect(discardDialog()).toBeNull()
      expectStillOpen(view)

      await act(async () => release())
      await waitFor(() => expect(view.onSaved).toHaveBeenCalled())
      expectClosedWith(view, 'onSaved')
    })

    describe('toasts', () => {
      const SAVE_FAILED =
        'Couldn’t save CRD-109. Check your connection and try again.'

      // jsdom lacks pointer capture, which Radix Toast's swipe handling calls on pointer up.
      const pointerCapture = [
        'hasPointerCapture',
        'setPointerCapture',
        'releasePointerCapture',
      ] as const
      const added: string[] = []
      beforeAll(() => {
        for (const name of pointerCapture) {
          if (!(name in Element.prototype)) {
            added.push(name)
            Object.defineProperty(Element.prototype, name, {
              configurable: true,
              writable: true,
              value: name === 'hasPointerCapture' ? () => false : () => {},
            })
          }
        }
      })
      afterAll(() => {
        for (const name of added.splice(0)) {
          delete (Element.prototype as unknown as Record<string, unknown>)[name]
        }
      })

      async function failedSaveWithChanges(
        change: (view: CardDetailRender) => Promise<void>,
      ) {
        const view = await loadedCard()
        await change(view)
        view.fake.failNext('updateCard', { kind: 'other' })
        await view.user.click(view.saveButton())
        await screen.findByText(SAVE_FAILED)
        return view
      }

      // tests.md: web-card-detail-ui A54
      it('keeps the card detail and the draft when the toast is closed', async () => {
        const view = await failedSaveWithChanges((each) =>
          each.user.type(each.titleField(), ' x'),
        )

        await view.user.click(screen.getByRole('button', { name: 'Close' }))
        await waitFor(() => expect(screen.queryByText(SAVE_FAILED)).toBeNull())
        await settle()

        expect(discardDialog()).toBeNull()
        expectStillOpen(view)
        expect((view.titleField() as HTMLInputElement).value).toMatch(/ x$/)
        expect(view.saveButton()).toHaveTextContent(/^Save changes$/)
      })

      // tests.md: web-card-detail-ui C48
      it('ignores a pointer down on the toast message but not one outside', async () => {
        const view = await failedSaveWithChanges((each) => changeTitle(each))
        const message = screen.getByText(SAVE_FAILED)

        await view.user.pointer({ keys: '[MouseLeft>]', target: message })
        await settle()

        expect(discardDialog()).toBeNull()
        expectStillOpen(view)
        expect(screen.getByText(SAVE_FAILED)).toBeInTheDocument()

        await view.user.pointer({ keys: '[/MouseLeft]', target: message })
        await view.user.pointer({
          keys: '[MouseLeft>]',
          target: view.outside(),
        })

        expect(
          await screen.findByRole('dialog', { name: 'Discard changes?' }),
        ).toBeInTheDocument()
        expectStillOpen(view)
      })
    })
  })

  // tests.md: web-card-detail-ui C36
  it.each([
    [
      'Cancel',
      (view: CardDetailRender) =>
        view.user.click(
          within(deleteDialog()!).getByRole('button', { name: 'Cancel' }),
        ),
    ],
    ['Escape', (view: CardDetailRender) => view.user.keyboard('{Escape}')],
  ])('closes only the idle delete dialog on %s', async (_, dismiss) => {
    const view = await loadedCard()
    await view.user.click(view.deleteButton())
    expect(deleteDialog()).toBeInTheDocument()

    await dismiss(view)
    await settle()

    expect(deleteDialog()).toBeNull()
    expect(view.fake.calls('deleteCard')).toEqual([])
    expectStillOpen(view)
    expect(view.titleField()).toBeInTheDocument()
  })

  // tests.md: web-card-detail-ui C39
  it('keeps the browser prompt after a failed save and removes it on unmount', async () => {
    const view = await loadedCard()
    await changeTitle(view)
    view.fake.failNext('updateCard', { kind: 'other' })
    await view.user.click(view.saveButton())
    await screen.findByText(
      'Couldn’t save CRD-109. Check your connection and try again.',
    )

    expect(beforeUnloadPrevented()).toBe(true)

    view.unmount()

    expect(beforeUnloadPrevented()).toBe(false)
  })

  describe('focus', () => {
    // tests.md: web-card-detail-ui C41
    it('focuses the title once the card has loaded', async () => {
      const view = renderCardDetail()

      const title = await view.loaded()

      await waitFor(() => expect(title).toHaveFocus())
    })

    // tests.md: web-card-detail-ui C41
    it('focuses the title once the card has loaded after Try again', async () => {
      const view = renderCardDetail({
        prepare: (fake) => fake.failNext('loadCard', { kind: 'other' }),
      })
      await view.user.click(
        await screen.findByRole('button', { name: 'Try again' }),
      )

      const title = await view.loaded()

      await waitFor(() => expect(title).toHaveFocus())
    })

    // tests.md: web-card-detail-ui C42
    it('returns focus to Close card after Keep editing', async () => {
      const view = await loadedCard()
      await changeTitle(view)
      await view.user.click(view.closeButton())

      await view.user.click(
        within(discardDialog()!).getByRole('button', { name: 'Keep editing' }),
      )

      await waitFor(() => expect(view.closeButton()).toHaveFocus())
    })

    // tests.md: web-card-detail-ui C42
    it('returns focus to the delete button after Cancel', async () => {
      const view = await loadedCard()
      await view.user.click(view.deleteButton())

      await view.user.click(
        within(deleteDialog()!).getByRole('button', { name: 'Cancel' }),
      )

      await waitFor(() => expect(view.deleteButton()).toHaveFocus())
    })
  })

  // tests.md: web-card-detail-ui C47
  it('loads the card again on every mount and never shows cached data first', async () => {
    const queryClient = createQueryClient()
    const first = await loadedCard({ queryClient })
    first.unmount()
    await first.fake.updateCard(first.boardId, sampleCard.id, {
      title: 'Changed elsewhere',
      description: sampleCard.description,
      labelIds: sampleCard.labels.map((label) => label.id),
    })
    const release = first.fake.holdNext('loadCard')

    const second = renderCardDetail({ queryClient, fake: first.fake })

    expect(
      await screen.findByRole('status', { name: 'Loading card' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Title' })).toBeNull()
    expect(second.fake.calls('loadCard')).toHaveLength(2)
    await act(async () => release())
    expect(await second.loaded()).toHaveValue('Changed elsewhere')
  })
})
