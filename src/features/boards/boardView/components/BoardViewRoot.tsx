import { DeleteBoardDialog } from '../../components/DeleteBoardDialog'
import { RenameBoardDialog } from '../../components/RenameBoardDialog'
import type { BoardDialogResult } from '../../hooks/boardDialogResult'
import {
  useBoardViewModel,
  type BoardViewCallbacks,
} from '../hooks/useBoardViewModel'
import type { BoardFilterParams } from '../hooks/useBoardFilter'
import { BoardViewScreen } from './BoardViewScreen'

type BoardViewRootProps = BoardViewCallbacks &
  BoardFilterParams & {
    boardId: string
  }

/**
 * The board screen's content area for one board. Needs `BoardViewDataAccessProvider`,
 * `BoardsDataAccessProvider`, a `ToastProvider` and an `AppBarSlotProvider` around it. It does no
 * routing: the host maps the callbacks to navigation, keeps the filter and passes in the labels.
 */
export function BoardViewRoot({
  boardId,
  filter,
  onFilterChange,
  labelList,
  ...callbacks
}: BoardViewRootProps) {
  const { state, onAction, onRenameColumn, boardSummary } = useBoardViewModel(
    boardId,
    callbacks,
    { filter, onFilterChange, labelList },
  )
  const dialog = state.ui.dialog?.kind
  const onClose = (result: BoardDialogResult) =>
    onAction({ type: 'boardDialogClose', result })
  return (
    <>
      <BoardViewScreen
        state={state}
        onAction={onAction}
        onRenameColumn={onRenameColumn}
      />
      <RenameBoardDialog
        board={dialog === 'renameBoard' ? boardSummary : null}
        onClose={onClose}
      />
      <DeleteBoardDialog
        board={dialog === 'deleteBoard' ? boardSummary : null}
        onClose={onClose}
      />
    </>
  )
}
