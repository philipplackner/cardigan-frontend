import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  type DataTag,
  type QueryClient,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query'
import type { LabelColor } from '@/core/ui'
import {
  LabelsError,
  type Label,
  type LabelsDataAccess,
  type LabelsErrorKind,
} from '../types'
import { sortLabelsByName } from '../utils/labelList'
import { useLabelsDataAccess } from './LabelsDataAccessContext'

export const labelsKeys = {
  all: ['labels'] as const,
}

type LabelsKey = typeof labelsKeys.all

export type LabelsQueryOptions = UseQueryOptions<
  Label[],
  Error,
  Label[],
  LabelsKey
> & { queryKey: DataTag<LabelsKey, Label[], Error> }

export type CreateLabelInput = { name: string; color: LabelColor }

export type UpdateLabelInput = {
  id: string
  name?: string
  color?: LabelColor
}

/** The label list. The Labels page, the dialogs' clash check and the picker share this one cache entry. */
export function labelsQueryOptions(
  dataAccess: LabelsDataAccess,
): LabelsQueryOptions {
  return queryOptions({
    queryKey: labelsKeys.all,
    queryFn: () => dataAccess.listLabels(),
  })
}

export function useLabels(): UseQueryResult<Label[], Error> {
  return useQuery(labelsQueryOptions(useLabelsDataAccess()))
}

/** The failure kind of a rejected label call. Anything that isn't a `LabelsError` counts as `other`. */
export function labelsErrorOf(error: unknown): LabelsErrorKind {
  return error instanceof LabelsError ? error.error : { kind: 'other' }
}

/** True for a server field error saying the name is already used. */
export function isNameClash(failure: LabelsErrorKind): boolean {
  return (
    failure.kind === 'invalid' &&
    failure.fields.some(
      (field) => field.field === 'name' && field.code === 'ALREADY_USED',
    )
  )
}

const invalidateLabels = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: labelsKeys.all })

function updateCachedLabels(
  queryClient: QueryClient,
  update: (labels: Label[]) => Label[],
) {
  queryClient.setQueryData<Label[]>(labelsKeys.all, (labels) =>
    labels ? update(labels) : labels,
  )
}

function putLabel(queryClient: QueryClient, label: Label) {
  updateCachedLabels(queryClient, (labels) =>
    sortLabelsByName([...labels.filter((each) => each.id !== label.id), label]),
  )
}

function removeLabel(queryClient: QueryClient, id: string) {
  updateCachedLabels(queryClient, (labels) =>
    labels.filter((label) => label.id !== id),
  )
}

/**
 * Creates a label. On success the label goes into the cached list, which is re-sorted. After a name
 * `ALREADY_USED` or any failure that can't show under the Name field, the list reloads, so a label
 * created despite a lost response is caught by the local clash check on retry.
 */
export function useCreateLabel(): UseMutationResult<
  Label,
  Error,
  CreateLabelInput
> {
  const dataAccess = useLabelsDataAccess()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateLabelInput) => dataAccess.createLabel(input),
    onSuccess: (label) => putLabel(queryClient, label),
    onError: (error) => {
      const failure = labelsErrorOf(error)
      if (failure.kind === 'sessionEnded') return
      const hasOtherNameError =
        failure.kind === 'invalid' &&
        failure.fields.some((field) => field.field === 'name') &&
        !isNameClash(failure)
      if (!hasOtherNameError) void invalidateLabels(queryClient)
    },
  })
}

/**
 * Updates a label with only the changed fields. On success the cached label is replaced and the list
 * re-sorted. On `notFound` the label is removed and the list reloads; on a name `ALREADY_USED` it reloads.
 */
export function useUpdateLabel(): UseMutationResult<
  Label,
  Error,
  UpdateLabelInput
> {
  const dataAccess = useLabelsDataAccess()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateLabelInput) =>
      dataAccess.updateLabel(id, input),
    onSuccess: (label) => putLabel(queryClient, label),
    onError: (error, { id }) => {
      const failure = labelsErrorOf(error)
      if (failure.kind === 'notFound') {
        removeLabel(queryClient, id)
        void invalidateLabels(queryClient)
      } else if (isNameClash(failure)) {
        void invalidateLabels(queryClient)
      }
    },
  })
}

/** Deletes a label by ID. A 404 counts as success. On success the label leaves the cached list. */
export function useDeleteLabel(): UseMutationResult<void, Error, string> {
  const dataAccess = useLabelsDataAccess()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await dataAccess.deleteLabel(id)
      } catch (error) {
        if (labelsErrorOf(error).kind !== 'notFound') throw error
      }
    },
    onSuccess: (_, id) => removeLabel(queryClient, id),
  })
}
