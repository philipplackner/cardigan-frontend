import { useEffect, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Button,
  Dialog,
  EmptyState,
  Field,
  Panel,
  RefreshIcon,
  CloudOffIcon,
  Skeleton,
  TextArea,
} from '@/core/ui'
import { CARD_TITLE_MAX } from '@/core/utils/cardText'
import type { TextError } from '@/core/utils/text'
import {
  hasChanges,
  isBusy,
  type CardDetailAction,
  type CardDetailState,
} from '../hooks/cardDetailReducer'
import type { CardFieldError } from '../types'
import { fieldErrors } from '../utils/cardDraft'
import { CARD_DESCRIPTION_MAX } from '../utils/cardText'
import { displayId } from '../utils/displayId'
import { formatCardTime } from '../utils/formatCardTime'
import type { CardDetailPlace, LabelsFieldSlotProps } from './CardDetailRoot'

export type CardDetailScreenProps = {
  state: CardDetailState
  /** The time the created and updated times are measured against. */
  now: Date
  place: CardDetailPlace
  onAction: (action: CardDetailAction) => void
  /** Renders the Labels field. Not called while loading or after a load failure. */
  renderLabelsField: (props: LabelsFieldSlotProps) => ReactNode
}

type FieldName = CardFieldError['field']

const LIMITS: Record<FieldName, number> = {
  title: CARD_TITLE_MAX,
  description: CARD_DESCRIPTION_MAX,
}

/** The card detail panel and its dialogs, rendered from `CardDetailState` only. */
export function CardDetailScreen({
  state,
  now,
  place,
  onAction,
  renderLabelsField,
}: CardDetailScreenProps) {
  const { t } = useTranslation('cards')
  const { t: tCommon } = useTranslation()
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const loadedCard = state.load.status === 'loaded' ? state.load.card : null
  const isLoaded = loadedCard !== null

  useEffect(() => {
    if (isLoaded) titleRef.current?.focus()
  }, [isLoaded])

  const id = loadedCard
    ? displayId(place.boardKey, loadedCard.number)
    : undefined
  const busy = isBusy(state)
  const close = () => onAction({ type: 'close' })

  function errorMessage(
    field: FieldName,
    error: TextError | CardFieldError | null,
  ) {
    if (error === null) return undefined
    const code = typeof error === 'string' ? error : error.code
    const max =
      (typeof error === 'string' ? undefined : error.max) ?? LIMITS[field]
    if (code === 'TOO_LONG') return t('errors.tooLong', { max })
    if (code === 'EMPTY' || code === 'REQUIRED')
      return t('errors.titleRequired')
    return field === 'title'
      ? tCommon('nameErrors.invalidCharacter')
      : t('errors.descriptionInvalidCharacter')
  }

  const cancelButton = (
    <Button variant="secondary" disabled={busy} onClick={close}>
      {t('footer.cancel')}
    </Button>
  )

  let body: ReactNode
  let footer: ReactNode = (
    <>
      <span className="flex-1" />
      {cancelButton}
    </>
  )

  if (!loadedCard || !state.draft) {
    body = (
      <CardDetailPlaceholder
        isError={state.load.status === 'error'}
        onRetry={() => onAction({ type: 'retryLoad' })}
      />
    )
  } else {
    const card = loadedCard
    const draft = state.draft
    const clientErrors = fieldErrors(draft)
    const shownError = (field: FieldName) =>
      state.showErrors
        ? errorMessage(field, state.serverErrors[field] ?? clientErrors[field])
        : undefined
    const titleError = shownError('title')
    const descriptionError = shownError('description')

    body = (
      <>
        <Field label={t('fields.title')} error={titleError}>
          <TextArea
            ref={titleRef}
            type="title"
            value={draft.title}
            disabled={state.saving}
            onChange={(event) =>
              onAction({ type: 'titleChange', value: event.target.value })
            }
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                event.preventDefault()
              }
            }}
          />
        </Field>
        {renderLabelsField({
          labels: draft.labels,
          onChange: (labels) => onAction({ type: 'labelsChange', labels }),
          disabled: busy,
          onLeaveWithoutSaving: () => onAction({ type: 'leaveWithoutSaving' }),
        })}
        <Field
          label={t('fields.description')}
          description={
            <p className="type-sans-12-regular-145 text-text-muted">
              {t('fields.descriptionHint')}
            </p>
          }
          error={descriptionError}
        >
          <TextArea
            type="description"
            value={draft.description}
            disabled={state.saving}
            onChange={(event) =>
              onAction({ type: 'descriptionChange', value: event.target.value })
            }
          />
        </Field>
        <div className="flex flex-col gap-4 type-mono-12.5-regular-145 text-text-muted">
          <p>{t('created', { time: formatCardTime(card.createdAt, now) })}</p>
          <p>{t('updated', { time: formatCardTime(card.updatedAt, now) })}</p>
        </div>
      </>
    )

    const saveLabel = state.saving
      ? t('footer.saving')
      : hasChanges(state)
        ? t('footer.saveChanges')
        : t('footer.save')
    footer = (
      <>
        <Button
          variant="dangerGhost"
          aria-label={t('footer.deleteLabel', { displayId: id })}
          disabled={busy}
          onClick={() => onAction({ type: 'deleteClick' })}
        >
          {t('footer.delete')}
        </Button>
        <span className="flex-1" />
        {cancelButton}
        <Button
          isLoading={state.saving}
          disabled={
            !state.saving &&
            (titleError !== undefined || descriptionError !== undefined)
          }
          onClick={() => onAction({ type: 'save' })}
        >
          {saveLabel}
        </Button>
      </>
    )
  }

  const deleteDialog = state.dialog?.kind === 'delete' ? state.dialog : null
  const isDeleting = deleteDialog?.deleting ?? false

  return (
    <>
      <Panel
        cardId={id ?? ''}
        context={t('context', { column: place.columnName })}
        phoneContext={t('phoneContext', {
          column: place.columnName,
          board: place.boardName,
        })}
        closeLabel={t('closeCard')}
        isCloseDisabled={busy}
        onClose={close}
        footer={footer}
      >
        {body}
      </Panel>
      {loadedCard && (
        <>
          <Dialog
            open={state.dialog?.kind === 'discard'}
            onOpenChange={(open) => {
              if (!open) onAction({ type: 'discardCancel' })
            }}
            title={t('discardDialog.title')}
            description={t('discardDialog.description', { displayId: id })}
            actions={
              <>
                <Button
                  variant="secondary"
                  className="phone:basis-full"
                  onClick={() => onAction({ type: 'discardCancel' })}
                >
                  {t('discardDialog.keepEditing')}
                </Button>
                <Button
                  variant="danger"
                  className="phone:basis-full"
                  onClick={() => onAction({ type: 'discardConfirm' })}
                >
                  {t('discardDialog.discard')}
                </Button>
              </>
            }
          />
          <Dialog
            open={deleteDialog !== null}
            onOpenChange={(open) => {
              if (!open) onAction({ type: 'deleteCancel' })
            }}
            title={t('deleteDialog.title', { displayId: id })}
            description={t('deleteDialog.description', {
              title: loadedCard.title,
            })}
            actions={
              <>
                <Button
                  variant="secondary"
                  className="phone:basis-full"
                  disabled={isDeleting}
                  onClick={() => onAction({ type: 'deleteCancel' })}
                >
                  {t('deleteDialog.cancel')}
                </Button>
                <Button
                  variant="danger"
                  className="phone:basis-full"
                  isLoading={isDeleting}
                  onClick={() => onAction({ type: 'deleteConfirm' })}
                >
                  {t('deleteDialog.submit')}
                </Button>
              </>
            }
          />
        </>
      )}
    </>
  )
}

type CardDetailPlaceholderProps = {
  isError: boolean
  onRetry: () => void
}

function CardDetailPlaceholder({
  isError,
  onRetry,
}: CardDetailPlaceholderProps) {
  const { t } = useTranslation('cards')
  if (isError) {
    return (
      <div className="flex flex-1 flex-col justify-center">
        <EmptyState
          icon={CloudOffIcon}
          type="error"
          title={t('loadError.title')}
          description={t('loadError.description')}
          actions={
            <Button variant="secondary" icon={RefreshIcon} onClick={onRetry}>
              {t('loadError.tryAgain')}
            </Button>
          }
        />
      </div>
    )
  }
  return (
    <div
      role="status"
      aria-label={t('loading')}
      aria-busy="true"
      className="flex flex-col gap-20"
    >
      <Skeleton className="h-[40px]" />
      <Skeleton className="h-[28px] w-1/2" />
      <Skeleton className="h-[120px]" />
    </div>
  )
}
