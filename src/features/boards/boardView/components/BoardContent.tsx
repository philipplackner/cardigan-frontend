import { useTranslation } from 'react-i18next'
import {
  AddColumnButton,
  Button,
  CloudOffIcon,
  ColumnsIcon,
  EmptyState,
  PlusIcon,
  RefreshIcon,
} from '@/core/ui'
import type {
  BoardViewAction,
  BoardViewState,
} from '../hooks/useBoardViewModel'
import { AddColumnForm } from './AddColumnForm'
import { BoardColumnList } from './BoardColumnList'
import { BoardSkeleton } from './BoardSkeleton'

type BoardContentProps = {
  state: BoardViewState
  onAction: (action: BoardViewAction) => void
}

/** The board area below the header: skeletons, a load error, the empty state or the columns. */
export function BoardContent({ state, onAction }: BoardContentProps) {
  const { t } = useTranslation('boardView')
  const { status, filter } = state
  const openAddColumn = () =>
    onAction({ type: 'inlineOpen', target: { kind: 'addColumn' } })
  const addColumnForm = state.ui.addColumn && (
    <AddColumnForm
      text={state.ui.addColumn.text}
      error={state.addColumnError}
      isSaving={state.isInlineSaving}
      onChange={(text) => onAction({ type: 'addColumnChange', text })}
      onSubmit={() => onAction({ type: 'addColumnSubmit' })}
      onCancel={() => onAction({ type: 'inlineClose' })}
      onOutside={() => onAction({ type: 'inlineOutside' })}
    />
  )
  const addColumnButton = (
    <AddColumnButton
      label={t('addColumn')}
      data-add-column
      disabled={state.isInlineSaving}
      onClick={openAddColumn}
    />
  )

  if (status.type === 'loading') {
    return (
      <div aria-busy className="flex items-start gap-12 phone:gap-10">
        <BoardSkeleton />
      </div>
    )
  }
  if (status.type === 'error') {
    return (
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
              onClick={() => onAction({ type: 'tryAgain' })}
            >
              {t('loadError.tryAgain')}
            </Button>
          }
        />
      </div>
    )
  }
  if (status.board.columns.length === 0) {
    return (
      addColumnForm || (
        <div className="flex flex-1 flex-col justify-center">
          <EmptyState
            icon={ColumnsIcon}
            title={t('noColumns.title')}
            description={t('noColumns.description')}
            actions={
              <Button icon={PlusIcon} data-add-column onClick={openAddColumn}>
                {t('addColumn')}
              </Button>
            }
          />
        </div>
      )
    )
  }
  return (
    <BoardColumnList
      state={state}
      board={status.board}
      trailing={addColumnForm || (filter.isActive ? null : addColumnButton)}
      onAction={onAction}
    />
  )
}
