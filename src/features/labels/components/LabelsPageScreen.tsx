import { useTranslation } from 'react-i18next'
import {
  AppBar,
  AppBarSlot,
  Button,
  ChevronLeftIcon,
  CloudOffIcon,
  EmptyState,
  IconButton,
  LabelIcon,
  LabelRow,
  PageHeader,
  PlusIcon,
  RefreshIcon,
  Skeleton,
} from '@/core/ui'
import type {
  LabelsPageAction,
  LabelsPageState,
} from '../hooks/useLabelsPageViewModel'

const SKELETON_ROWS = 5

export type LabelsPageScreenProps = {
  state: LabelsPageState
  onAction: (action: LabelsPageAction) => void
  onBack: () => void
}

/** The Labels page without its dialogs. A header on tablet and desktop, app bar content on phone. */
export function LabelsPageScreen({
  state,
  onAction,
  onBack,
}: LabelsPageScreenProps) {
  const { t } = useTranslation('labels')
  const { status, labels } = state
  const countText =
    status === 'ready' ? t('labelCount', { count: labels.length }) : undefined
  const openNew = () => onAction({ type: 'openNew' })

  return (
    <>
      <AppBarSlot>
        <AppBar
          type="title"
          title={t('title')}
          leading={
            <IconButton
              size="large"
              icon={ChevronLeftIcon}
              label={t('back')}
              onClick={onBack}
            />
          }
          actions={
            <IconButton
              size="large"
              icon={PlusIcon}
              label={t('newLabel')}
              onClick={openNew}
            />
          }
        />
      </AppBarSlot>

      <div className="flex min-h-full flex-col">
        <PageHeader
          className="phone:hidden"
          title={t('title')}
          meta={countText}
          actions={
            <Button icon={PlusIcon} onClick={openNew}>
              {t('newLabel')}
            </Button>
          }
        />
        <div className="flex w-full max-w-[720px] flex-1 flex-col gap-16 p-24 phone:px-16 phone:pt-12">
          <p className="type-sans-13.5-regular-145 text-text-muted phone:type-sans-14.5-regular-145">
            {t('intro')}
          </p>
          {status === 'empty' ? (
            <div className="flex flex-1 flex-col justify-center">
              <EmptyState
                icon={LabelIcon}
                title={t('empty.title')}
                description={t('empty.description')}
                actions={
                  <Button icon={PlusIcon} onClick={openNew}>
                    {t('newLabel')}
                  </Button>
                }
              />
            </div>
          ) : status === 'error' ? (
            <div className="flex flex-1 flex-col justify-center">
              <EmptyState
                type="error"
                icon={CloudOffIcon}
                title={t('loadError.title')}
                description={t('loadError.description')}
                actions={
                  <Button
                    variant="secondary"
                    icon={RefreshIcon}
                    onClick={() => onAction({ type: 'retry' })}
                  >
                    {t('loadError.tryAgain')}
                  </Button>
                }
              />
            </div>
          ) : (
            <ul
              aria-busy={status === 'loading' || undefined}
              className="flex flex-col rounded-10 border border-border bg-background-surface"
            >
              {status === 'loading'
                ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
                    <li
                      key={index}
                      aria-hidden
                      className="flex items-center gap-12 border-b border-border py-14 pr-8 pl-16 last:border-b-0"
                    >
                      <Skeleton className="size-10 rounded-full" />
                      <Skeleton className="h-12 w-[140px] max-w-full" />
                    </li>
                  ))
                : labels.map((label, index) => (
                    <li key={label.id}>
                      <LabelRow
                        name={label.name}
                        color={label.color}
                        editLabel={t('editLabel', { name: label.name })}
                        deleteLabel={t('deleteLabel', { name: label.name })}
                        onEdit={() => onAction({ type: 'openEdit', label })}
                        onDelete={() => onAction({ type: 'openDelete', label })}
                        hasDivider={index < labels.length - 1}
                      />
                    </li>
                  ))}
            </ul>
          )}
        </div>
      </div>
    </>
  )
}
