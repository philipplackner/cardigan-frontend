import { useRef } from 'react'
import { AppBarSlot } from '@/core/ui'
import type {
  BoardViewAction,
  BoardViewState,
} from '../hooks/useBoardViewModel'
import type { BoardDetail } from '../types'
import { CardDragArea } from './CardDragArea'
import { DeleteColumnDialog } from './DeleteColumnDialog'
import { DiscardInlineDialog } from './DiscardInlineDialog'
import { RenameColumnDialog } from './RenameColumnDialog'
import { BoardAppBarContent } from './BoardAppBarContent'
import { BoardContent } from './BoardContent'
import { BoardHeader } from './BoardHeader'
import { BoardViewMenu } from './BoardViewMenu'
import { FilterBar } from './FilterBar'
import { FilterControls, CompactSearch } from './FilterControls'
import { useFocusRequest } from './useFocusRequest'

type BoardViewScreenProps = {
  state: BoardViewState
  onAction: (action: BoardViewAction) => void
  /** Saves a column's new name. Resolves with the error to show under the field, if any. */
  onRenameColumn: (name: string) => Promise<string | undefined>
}

const countCards = (board: BoardDetail) =>
  board.columns.reduce((sum, column) => sum + column.cards.length, 0)

export function BoardViewScreen({
  state,
  onAction,
  onRenameColumn,
}: BoardViewScreenProps) {
  const { status, header, filter } = state
  const board = status.type === 'ready' ? status.board : null
  const cardCount = board ? countCards(board) : null
  const areaRef = useRef<HTMLDivElement>(null)
  useFocusRequest(state.ui.focusRequest)
  const dialogColumn = (kind: 'renameColumn' | 'deleteColumn') => {
    const dialog = state.ui.dialog
    if (dialog?.kind !== kind) return null
    return (
      board?.columns.find((column) => column.id === dialog.columnId) ?? null
    )
  }

  const boardMenu = (placement: 'header' | 'appBar') =>
    board && (
      <BoardViewMenu
        placement={placement}
        onRename={() =>
          onAction({ type: 'dialogOpen', dialog: { kind: 'renameBoard' } })
        }
        onExport={() => onAction({ type: 'export' })}
        onDelete={() =>
          onAction({ type: 'dialogOpen', dialog: { kind: 'deleteBoard' } })
        }
      />
    )

  const filterControls = (placement: 'header' | 'appBar') =>
    board && (
      <FilterControls
        placement={placement}
        filter={filter}
        onAction={onAction}
      />
    )

  return (
    <>
      <AppBarSlot>
        <BoardAppBarContent
          header={header}
          cardCount={cardCount}
          onBack={() => onAction({ type: 'back' })}
          filterControls={filterControls('appBar')}
          menu={boardMenu('appBar')}
        />
      </AppBarSlot>
      <div className="flex h-full min-h-[0] flex-col">
        <BoardHeader
          header={header}
          cardCount={cardCount}
          isRefreshing={state.isRefreshing}
          onRefresh={() => onAction({ type: 'refresh' })}
          filterControls={filterControls('header')}
          menu={boardMenu('header')}
        />
        {board && (
          <>
            <CompactSearch filter={filter} onAction={onAction} />
            <FilterBar filter={filter} onAction={onAction} />
          </>
        )}
        <CardDragArea
          boardKey={header?.key ?? ''}
          columns={state.visibleColumns}
          areaRef={areaRef}
          onDrop={(drop, isKeyboard) =>
            onAction({ type: 'moveCard', ...drop, focus: isKeyboard })
          }
        >
          <div
            ref={areaRef}
            data-testid="board-content"
            className="flex min-h-[0] flex-1 flex-col overflow-auto px-20 py-16 phone:px-12 phone:pt-8 phone:pb-12"
          >
            <BoardContent state={state} onAction={onAction} />
          </div>
        </CardDragArea>
      </div>
      <RenameColumnDialog
        column={dialogColumn('renameColumn')}
        isSaving={state.isRenamingColumn}
        onSubmit={onRenameColumn}
        onCancel={() => onAction({ type: 'dialogClose' })}
      />
      <DeleteColumnDialog
        column={(() => {
          const column = dialogColumn('deleteColumn')
          return column && { ...column, cardCount: column.cards.length }
        })()}
        isDeleting={state.isDeletingColumn}
        isDeleteBlocked={state.isDeleteBlocked}
        onConfirm={() => onAction({ type: 'deleteColumnConfirm' })}
        onCancel={() => onAction({ type: 'dialogClose' })}
      />
      <DiscardInlineDialog
        open={state.ui.dialog?.kind === 'discardInline'}
        quickAddColumnName={
          state.ui.quickAdd
            ? (board?.columns.find(
                (column) => column.id === state.ui.quickAdd?.columnId,
              )?.name ?? '')
            : null
        }
        onKeepEditing={() => onAction({ type: 'discardKeep' })}
        onDiscard={() => onAction({ type: 'discardConfirm' })}
      />
    </>
  )
}
