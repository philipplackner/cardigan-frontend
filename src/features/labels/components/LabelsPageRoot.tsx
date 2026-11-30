import { useLabelsPageViewModel } from '../hooks/useLabelsPageViewModel'
import { DeleteLabelDialog } from './DeleteLabelDialog'
import { LabelDialog } from './LabelDialog'
import { LabelsPageScreen } from './LabelsPageScreen'

export type LabelsPageRootProps = {
  /** Leaves the page. The phone app bar's Back button calls it. */
  onBack: () => void
}

/** The Labels page: list, dialogs and their data. */
export function LabelsPageRoot({ onBack }: LabelsPageRootProps) {
  const { onAction, ...state } = useLabelsPageViewModel()
  const { dialog } = state
  const closeDialog = () => onAction({ type: 'closeDialog' })

  return (
    <>
      <LabelsPageScreen state={state} onAction={onAction} onBack={onBack} />
      {dialog.kind === 'new' && <LabelDialog onClose={closeDialog} />}
      {dialog.kind === 'edit' && (
        <LabelDialog
          key={dialog.label.id}
          label={dialog.label}
          onClose={closeDialog}
        />
      )}
      {dialog.kind === 'delete' && (
        <DeleteLabelDialog
          key={dialog.label.id}
          label={dialog.label}
          onClose={closeDialog}
        />
      )}
    </>
  )
}
