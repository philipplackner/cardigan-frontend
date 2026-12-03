import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast } from '@/core/ui'
import { useNow } from '@/core/utils/useNow'
import { useCardsDataAccess } from '../api/CardsDataAccessContext'
import {
  cardKeys,
  cardQueryOptions,
  cardsErrorOf,
  useDeleteCard,
  useUpdateCard,
} from '../api/cardQueries'
import type { CardDetailCallbacks } from '../components/CardDetailRoot'
import { toCardUpdate } from '../utils/cardDraft'
import { displayId } from '../utils/displayId'
import {
  cardDetailReducer,
  hasChanges,
  initialCardDetailState,
  isBusy,
  isKnownFieldError,
  type CardDetailAction,
  type CardDetailState,
} from './cardDetailReducer'

export type CardDetailViewModel = {
  state: CardDetailState
  /** The time the card's timestamps are measured against. Taken on mount and on every load. */
  now: Date
  onAction: (action: CardDetailAction) => void
  /** See `CardDetailLeaveGuard.requestLeave`. */
  requestLeave: () => Promise<boolean>
}

/**
 * Loads, saves and deletes the card and holds the draft. Calls exactly one callback per close.
 * `boardKey` builds the display ID for the toasts.
 */
export function useCardDetailViewModel(
  boardId: string,
  cardId: string,
  callbacks: CardDetailCallbacks,
  boardKey: string,
): CardDetailViewModel {
  const { t } = useTranslation('cards')
  const toast = useToast()
  const dataAccess = useCardsDataAccess()
  const queryClient = useQueryClient()
  const updateCard = useUpdateCard(boardId, cardId)
  const deleteCard = useDeleteCard(boardId, cardId)
  const [state, setState] = useState(initialCardDetailState)
  const [loadedAt, setLoadedAt] = useState(0)
  const now = useNow(loadedAt)
  // The latest state for handlers that run between renders, such as a leave request right after an edit.
  const stateRef = useRef(state)
  const isClosedRef = useRef(false)
  const pendingLeavesRef = useRef<((canLeave: boolean) => void)[]>([])
  const callbacksRef = useRef(callbacks)
  useEffect(() => {
    callbacksRef.current = callbacks
  })

  function apply(action: CardDetailAction) {
    const next = cardDetailReducer(stateRef.current, action)
    stateRef.current = next
    setState(next)
    return next
  }

  // At most one callback runs over the Root's lifetime.
  function finish(call: (callbacks: CardDetailCallbacks) => void) {
    if (isClosedRef.current) return
    isClosedRef.current = true
    call(callbacksRef.current)
  }

  function answerLeaves(canLeave: boolean) {
    for (const resolve of pendingLeavesRef.current.splice(0)) resolve(canLeave)
  }

  function cardDisplayId() {
    const { load } = stateRef.current
    return load.status === 'loaded' ? displayId(boardKey, load.card.number) : ''
  }

  function gone() {
    toast.show({ type: 'error', message: t('toasts.gone') })
    queryClient.removeQueries({ queryKey: cardKeys.detail(boardId, cardId) })
    finish((each) => each.onGone(cardId))
  }

  const isLoading = state.load.status === 'loading'
  useEffect(() => {
    if (!isLoading) return
    let isActive = true
    const retry = queryClient.getDefaultOptions().queries?.retry
    queryClient
      .fetchQuery(cardQueryOptions(dataAccess, boardId, cardId, retry))
      .then(
        (card) => {
          if (!isActive) return
          setLoadedAt(
            queryClient.getQueryState(cardKeys.detail(boardId, cardId))
              ?.dataUpdatedAt ?? 0,
          )
          apply({ type: 'loaded', card })
        },
        (error: unknown) => {
          if (!isActive) return
          if (cardsErrorOf(error).kind === 'notFound') gone()
          else apply({ type: 'loadFailed' })
        },
      )
    return () => {
      isActive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads once per entry into the loading state: on mount and after retryLoad
  }, [isLoading])

  useEffect(
    () => () => {
      queryClient.removeQueries({ queryKey: cardKeys.detail(boardId, cardId) })
      answerLeaves(false)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on unmount only; hosts key the Root by board and card ID
    [],
  )

  function save() {
    const current = stateRef.current
    if (current.load.status === 'loaded' && !isBusy(current)) {
      if (!current.dialog && !hasChanges(current)) {
        finish((each) => each.onClose())
        return
      }
    }
    const next = apply({ type: 'save' })
    if (!next.saving || current.saving || !next.draft) return
    const id = cardDisplayId()
    updateCard.mutate(toCardUpdate(next.draft), {
      onSuccess: (card) => {
        apply({ type: 'saveSucceeded', card })
        finish((each) => each.onSaved(card))
      },
      onError: (error) => {
        const kind = cardsErrorOf(error)
        if (kind.kind === 'notFound') {
          apply({ type: 'saveFailed', error: kind })
          gone()
          return
        }
        apply({ type: 'saveFailed', error: kind })
        const isFullyShown =
          kind.kind === 'invalid' &&
          kind.fields.length > 0 &&
          kind.fields.every(isKnownFieldError)
        if (!isFullyShown) {
          toast.show({
            type: 'error',
            message: t('toasts.saveFailed', { displayId: id }),
          })
        }
      },
    })
  }

  function confirmDelete() {
    const current = stateRef.current
    const next = apply({ type: 'deleteConfirm' })
    const started =
      next.dialog?.kind === 'delete' &&
      next.dialog.deleting &&
      !(current.dialog?.kind === 'delete' && current.dialog.deleting)
    if (!started) return
    const id = cardDisplayId()
    deleteCard.mutate(undefined, {
      onSuccess: () => finish((each) => each.onDeleted(cardId)),
      onError: () => {
        apply({ type: 'deleteFailed' })
        toast.show({
          type: 'error',
          message: t('toasts.deleteFailed', { displayId: id }),
        })
      },
    })
  }

  function close(current: CardDetailState) {
    if (isBusy(current) || current.dialog) return
    if (current.load.status !== 'loaded' || !hasChanges(current)) {
      finish((each) => each.onClose())
      return
    }
    apply({ type: 'close' })
  }

  function confirmDiscard(current: CardDetailState) {
    if (current.dialog?.kind !== 'discard') return
    const isLeave = current.dialog.reason === 'leave'
    apply({ type: 'discardConfirm' })
    if (isLeave) answerLeaves(true)
    else finish((each) => each.onClose())
  }

  function onAction(action: CardDetailAction) {
    if (isClosedRef.current) return
    const current = stateRef.current
    switch (action.type) {
      case 'close':
        close(current)
        return
      case 'save':
        save()
        return
      case 'deleteConfirm':
        confirmDelete()
        return
      case 'discardConfirm':
        confirmDiscard(current)
        return
      case 'discardCancel':
        apply(action)
        answerLeaves(false)
        return
      case 'leaveWithoutSaving':
        if (isBusy(current)) return
        finish((each) => each.onClose())
        return
      default:
        apply(action)
    }
  }

  function requestLeave(): Promise<boolean> {
    const current = stateRef.current
    if (isClosedRef.current) return Promise.resolve(true)
    if (isBusy(current)) return Promise.resolve(false)
    if (!hasChanges(current)) return Promise.resolve(true)
    apply({ type: 'leaveRequest' })
    return new Promise((resolve) => pendingLeavesRef.current.push(resolve))
  }

  return { state, now, onAction, requestLeave }
}
