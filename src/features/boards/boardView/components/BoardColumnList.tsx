import type { ReactNode } from 'react'
import type {
  BoardViewAction,
  BoardViewState,
} from '../hooks/useBoardViewModel'
import type { BoardDetail } from '../types'
import { BoardColumn } from './BoardColumn'
import { BoardColumns } from './BoardColumns'
import { ColumnMenu } from './ColumnMenu'
import { QuickAddForm } from './QuickAddForm'

type BoardColumnListProps = {
  state: BoardViewState
  /** With all its cards. The shown ones come from `state.visibleColumns`. */
  board: BoardDetail
  trailing: ReactNode
  onAction: (action: BoardViewAction) => void
}

/** The visible columns with their menus, cards and quick add. */
export function BoardColumnList({
  state,
  board,
  trailing,
  onAction,
}: BoardColumnListProps) {
  return (
    <BoardColumns
      columns={state.visibleColumns}
      trailing={trailing}
      renderColumn={(column, index) => (
        <BoardColumn
          key={column.id}
          boardKey={board.key}
          column={column}
          totalCount={board.columns[index]?.cards.length ?? 0}
          isFiltered={state.filter.isActive}
          menu={
            <ColumnMenu
              columnId={column.id}
              columnName={column.name}
              isFirst={index === 0}
              isLast={index === board.columns.length - 1}
              isMoving={state.ui.movingColumnId !== null}
              onMoveLeft={() =>
                onAction({
                  type: 'moveColumn',
                  columnId: column.id,
                  direction: 'left',
                })
              }
              onMoveRight={() =>
                onAction({
                  type: 'moveColumn',
                  columnId: column.id,
                  direction: 'right',
                })
              }
              onRename={() =>
                onAction({
                  type: 'dialogOpen',
                  dialog: { kind: 'renameColumn', columnId: column.id },
                })
              }
              onDelete={() =>
                onAction({
                  type: 'dialogOpen',
                  dialog: { kind: 'deleteColumn', columnId: column.id },
                })
              }
            />
          }
          isAddCardDisabled={state.isInlineSaving}
          footer={
            state.ui.quickAdd?.columnId === column.id ? (
              <QuickAddForm
                text={state.ui.quickAdd.text}
                error={state.quickAddError}
                isSaving={state.isInlineSaving}
                onChange={(text) => onAction({ type: 'quickAddChange', text })}
                onSubmit={() => onAction({ type: 'quickAddSubmit' })}
                onCancel={() => onAction({ type: 'inlineClose' })}
                onOutside={() => onAction({ type: 'inlineOutside' })}
              />
            ) : undefined
          }
          onAddCard={() =>
            onAction({
              type: 'inlineOpen',
              target: { kind: 'quickAdd', columnId: column.id },
            })
          }
          onOpenCard={(cardId) => onAction({ type: 'openCard', cardId })}
        />
      )}
    />
  )
}
