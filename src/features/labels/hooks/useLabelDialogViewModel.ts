import { useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useToast, type LabelColor } from '@/core/ui'
import { useLabelsDataAccess } from '../api/LabelsDataAccessContext'
import {
  labelsErrorOf,
  labelsQueryOptions,
  useCreateLabel,
  useUpdateLabel,
} from '../api/labelsQueries'
import type { Label, LabelFieldError } from '../types'
import { findNameClash } from '../utils/labelList'
import {
  checkLabelName,
  LABEL_NAME_MAX,
  labelNameErrorKey,
} from '../utils/labelName'

export type LabelDialogAction =
  | { type: 'changeName'; value: string }
  | { type: 'changeColor'; color: LabelColor }
  | { type: 'submit' }
  | { type: 'cancel' }

export type LabelDialogParams = {
  /** The label to edit. Absent for the New label dialog. */
  label?: Label
  onClose: () => void
}

export type LabelDialogViewModel = {
  /** Starts as `''` for a new label, or the label's name. */
  name: string
  /** Starts as `'red'` for a new label, or the label's color. */
  color: LabelColor
  /** Translated text, shown only after the first submit. */
  nameError: string | null
  isSaving: boolean
  /** False while a name error shows, a save runs, or the reload after a failed create runs. */
  canSubmit: boolean
  onAction: (action: LabelDialogAction) => void
}

export function useLabelDialogViewModel({
  label,
  onClose,
}: LabelDialogParams): LabelDialogViewModel {
  const { t } = useTranslation('labels')
  const { t: tCommon } = useTranslation()
  const toast = useToast()
  // Reads the page's cached list only. Opening the dialog must not load it, so the server decides clashes until the page has the list.
  const labels = useQuery({
    ...labelsQueryOptions(useLabelsDataAccess()),
    enabled: false,
  })
  const createLabel = useCreateLabel()
  const updateLabel = useUpdateLabel()
  const [name, setName] = useState(label?.name ?? '')
  const [color, setColor] = useState<LabelColor>(label?.color ?? 'red')
  const [isSubmitted, setIsSubmitted] = useState(false)
  // Local errors are checked on submit and on name changes only, so a reload alone never adds one.
  const [localError, setLocalError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const [hasCreateFailed, setHasCreateFailed] = useState(false)
  // The pending state renders a frame late, so a fast second Enter would send twice without this.
  const isSending = useRef(false)

  const isSaving = createLabel.isPending || updateLabel.isPending
  const isWaitingForReload = hasCreateFailed && labels.isFetching

  const checkName = (value: string): string | null => {
    const check = checkLabelName(value)
    if (check.error) {
      return tCommon(labelNameErrorKey(check.error), { n: LABEL_NAME_MAX })
    }
    const clash =
      labels.data && findNameClash(labels.data, check.value, label?.id)
    return clash ? t('dialog.nameClash', { name: check.value }) : null
  }

  const nameError = serverError ?? localError

  const fieldErrorText = (field: LabelFieldError, sentName: string) =>
    field.code === 'ALREADY_USED'
      ? t('dialog.nameClash', { name: sentName })
      : tCommon(labelNameErrorKey(field.code), {
          n: field.max ?? LABEL_NAME_MAX,
        })

  /** Shows a name field error and returns true, or returns false when the failure has none. */
  const showNameError = (error: unknown, sentName: string) => {
    const failure = labelsErrorOf(error)
    const nameField =
      failure.kind === 'invalid'
        ? failure.fields.find((field) => field.field === 'name')
        : undefined
    if (!nameField) return false
    setServerError(fieldErrorText(nameField, sentName))
    return true
  }

  const send = (sentName: string) => {
    isSending.current = true
    const settle = () => {
      isSending.current = false
    }
    if (!label) {
      setHasCreateFailed(false)
      createLabel.mutate(
        { name: sentName, color },
        {
          onSuccess: onClose,
          onError: (error) => {
            if (labelsErrorOf(error).kind === 'sessionEnded') return
            if (showNameError(error, sentName)) return
            setHasCreateFailed(true)
            toast.show({ type: 'error', message: t('dialog.createFailed') })
          },
          onSettled: settle,
        },
      )
      return
    }
    updateLabel.mutate(
      {
        id: label.id,
        ...(sentName !== label.name && { name: sentName }),
        ...(color !== label.color && { color }),
      },
      {
        onSuccess: onClose,
        onError: (error) => {
          const failure = labelsErrorOf(error)
          if (failure.kind === 'sessionEnded') return
          if (failure.kind === 'notFound') {
            onClose()
            toast.show({
              type: 'error',
              message: t('dialog.notFound', { name: label.name }),
            })
            return
          }
          if (showNameError(error, sentName)) return
          toast.show({
            type: 'error',
            message: t('dialog.saveFailed', { name: label.name }),
          })
        },
        onSettled: settle,
      },
    )
  }

  const submit = () => {
    if (isSending.current || isWaitingForReload) return
    setIsSubmitted(true)
    const error = checkName(name)
    setLocalError(error)
    if (serverError || error) return
    const sentName = checkLabelName(name).value
    if (label && sentName === label.name && color === label.color) {
      onClose()
      return
    }
    send(sentName)
  }

  const onAction = (action: LabelDialogAction) => {
    switch (action.type) {
      case 'changeName':
        if (isSending.current) return
        setName(action.value)
        setServerError(null)
        if (isSubmitted) setLocalError(checkName(action.value))
        return
      case 'changeColor':
        if (isSending.current) return
        setColor(action.color)
        return
      case 'submit':
        submit()
        return
      case 'cancel':
        if (!isSending.current) onClose()
    }
  }

  return {
    name,
    color,
    nameError,
    isSaving,
    canSubmit: nameError === null && !isSaving && !isWaitingForReload,
    onAction,
  }
}
