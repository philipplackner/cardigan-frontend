import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { expect, onTestFinished, vi } from 'vitest'
import { createTestQueryClient } from '@/core/api/queryClient'
import { AppLayout, ToastProvider } from '@/core/ui'
import { ClockProvider } from '@/core/utils/ClockProvider'
import { CardsDataAccessProvider } from '../api/CardsDataAccessProvider'
import {
  CardDetailRoot,
  type CardDetailLeaveGuard,
  type CardDetailPlace,
  type LabelsFieldSlotProps,
} from '../components/CardDetailRoot'
import type { CardDetail } from '../types'
import {
  createInMemoryCardsDataAccess,
  type InMemoryCardsDataAccess,
} from './createInMemoryCardsDataAccess'
import { FakeLabelsField } from './FakeLabelsField'
import { installMatchMediaStub, type MatchMediaStub } from './matchMediaStub'
import { sampleBoardId, sampleCard, samplePlace } from './sampleCards'

/** jsdom lacks `ResizeObserver`, which `TextArea` uses to fit its height. Observing does nothing here. */
function installResizeObserverStub() {
  if (typeof globalThis.ResizeObserver === 'function') return
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}

let installedMedia: MatchMediaStub | null = null

/**
 * Installs the `matchMedia` stub once per test, so `useIsPhoneLayout` works in jsdom, and removes it
 * when the test ends. A second render in the same test keeps the stub and its current answer.
 */
function matchMediaStubForTest(isPhone: boolean): MatchMediaStub {
  if (installedMedia) return installedMedia
  const media = installMatchMediaStub(isPhone)
  installedMedia = media
  onTestFinished(() => {
    media.restore()
    installedMedia = null
  })
  return media
}

export type CardDetailCallbackName =
  'onClose' | 'onSaved' | 'onDeleted' | 'onGone'

type Options = {
  /** The cards the fake stores. Defaults to the sample card. Ignored when `fake` is given. */
  cards?: readonly CardDetail[]
  /** Reuse a fake, for example across two renders. */
  fake?: InMemoryCardsDataAccess
  boardId?: string
  cardId?: string
  place?: CardDetailPlace
  /** Defaults to `createTestQueryClient()`. Pass one to change the defaults or to share it across renders. */
  queryClient?: QueryClient
  /** Prepare the fake before the first render, for example to hold or fail the first load. */
  prepare?: (fake: InMemoryCardsDataAccess) => void
  /** Whether `matchMedia` answers `PHONE_MEDIA_QUERY` with `true` at first. Defaults to `false`. */
  isPhone?: boolean
  /** The clock the card detail measures its timestamps against. Defaults to the real time. */
  clock?: () => Date
}

/**
 * Renders `CardDetailRoot` in `AppLayout`'s panel slot, as a host would, with the Query, Toast and
 * data access providers, spy callbacks, `FakeLabelsField` and a `leaveGuardRef`. The content area
 * holds a "Board content" button to click outside the card detail. The Root is never unmounted on a
 * callback; call `unmount` for that.
 */
export function renderCardDetail({
  cards,
  fake: givenFake,
  boardId = sampleBoardId,
  cardId = sampleCard.id,
  place = samplePlace,
  queryClient = createTestQueryClient(),
  prepare,
  isPhone = false,
  clock = () => new Date(),
}: Options = {}) {
  installResizeObserverStub()
  const media = matchMediaStubForTest(isPhone)
  const fake = givenFake ?? createInMemoryCardsDataAccess({ cards })
  prepare?.(fake)
  const callbacks = {
    onClose: vi.fn<() => void>(),
    onSaved: vi.fn<(card: CardDetail) => void>(),
    onDeleted: vi.fn<(cardId: string) => void>(),
    onGone: vi.fn<(cardId: string) => void>(),
  }
  const guardRef = createRef<CardDetailLeaveGuard>()
  const labelsFieldProps: LabelsFieldSlotProps[] = []
  const user = userEvent.setup()

  const result = render(
    <ClockProvider clock={clock}>
      <QueryClientProvider client={queryClient}>
        <CardsDataAccessProvider dataAccess={fake}>
          <ToastProvider closeLabel="Close">
            <AppLayout
              sidebar={null}
              appBar={null}
              panel={
                <div data-testid="card-detail" className="h-full">
                  <CardDetailRoot
                    key={`${boardId}/${cardId}`}
                    boardId={boardId}
                    cardId={cardId}
                    place={place}
                    leaveGuardRef={guardRef}
                    renderLabelsField={(props) => {
                      labelsFieldProps.push(props)
                      return <FakeLabelsField {...props} />
                    }}
                    {...callbacks}
                  />
                </div>
              }
            >
              <button type="button">Board content</button>
            </AppLayout>
          </ToastProvider>
        </CardsDataAccessProvider>
      </QueryClientProvider>
    </ClockProvider>,
  )

  const panel = () => within(screen.getByTestId('card-detail'))

  return {
    user,
    fake,
    queryClient,
    boardId,
    cardId,
    ...callbacks,
    callbacks,
    unmount: result.unmount,
    /** The `matchMedia` stub of this test. `setPhone` switches the layout like a resize does. */
    media,
    /** Asks the leave guard, as a host does before navigating. Returns the guard's promise. */
    requestLeave(): Promise<boolean> {
      const guard = guardRef.current
      if (!guard) throw new Error('CardDetailRoot did not set leaveGuardRef')
      let answer!: Promise<boolean>
      act(() => {
        answer = guard.requestLeave()
      })
      return answer
    },
    /** The props of the latest `renderLabelsField` call, or `undefined` before the first. */
    labelsFieldProps: () => labelsFieldProps.at(-1),
    /** Everything inside the card detail. */
    panel,
    /** Waits until the loaded card's Title field shows. */
    loaded: () => screen.findByRole('textbox', { name: 'Title' }),
    titleField: () => screen.getByRole('textbox', { name: 'Title' }),
    descriptionField: () =>
      screen.getByRole('textbox', { name: 'Description' }),
    /** The footer's primary button: "Save", "Save changes" or "Saving…". */
    saveButton: () =>
      screen.getByRole('button', { name: /^(Save|Save changes|Saving…)$/ }),
    deleteButton: () =>
      screen.getByRole('button', { name: 'Delete card CRD-109' }),
    closeButton: () => screen.getByRole('button', { name: 'Close card' }),
    /** A control in the board content area, outside the card detail. */
    outside: () => screen.getByRole('button', { name: 'Board content' }),
  }
}

export type CardDetailRender = ReturnType<typeof renderCardDetail>

/** Exactly `name` of the four callbacks was called, once, and the other three not at all. */
export function expectClosedWith(
  rendered: Pick<CardDetailRender, 'callbacks'>,
  name: CardDetailCallbackName,
) {
  for (const [each, spy] of Object.entries(rendered.callbacks)) {
    if (each === name) expect(spy, each).toHaveBeenCalledTimes(1)
    else expect(spy, each).not.toHaveBeenCalled()
  }
}

/** None of the four callbacks was called. */
export function expectStillOpen(rendered: Pick<CardDetailRender, 'callbacks'>) {
  for (const [each, spy] of Object.entries(rendered.callbacks)) {
    expect(spy, each).not.toHaveBeenCalled()
  }
}

/** A disabled control: the `disabled` attribute, or `aria-disabled` as `Button`'s loading state sets it. */
export function expectUnavailable(element: HTMLElement) {
  expect(
    element.hasAttribute('disabled') ||
      element.getAttribute('aria-disabled') === 'true',
    `${element.outerHTML} is not disabled`,
  ).toBe(true)
}

/** Follows a promise without awaiting it, so a test can check that it hasn't settled yet. */
export function track<T>(promise: Promise<T>) {
  const state: { settled: boolean; value: T | undefined } = {
    settled: false,
    value: undefined,
  }
  void promise.then((value) => {
    state.settled = true
    state.value = value
  })
  return state
}

/** Lets pending promises and timers run inside `act`. */
export const settle = (ms = 20) =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
