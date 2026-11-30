import type {
  DataTag,
  UseMutationResult,
  UseQueryOptions,
  UseQueryResult,
} from '@tanstack/react-query'
import type { LabelColor } from '@/core/ui'
import type { Label, LabelsDataAccess, LabelsErrorKind } from '../types'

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
  _dataAccess: LabelsDataAccess,
): LabelsQueryOptions {
  throw new Error('not implemented')
}

export function useLabels(): UseQueryResult<Label[], Error> {
  throw new Error('not implemented')
}

/** The failure kind of a rejected label call. Anything that isn't a `LabelsError` counts as `other`. */
export function labelsErrorOf(_error: unknown): LabelsErrorKind {
  throw new Error('not implemented')
}

/**
 * Creates a label. On success the label goes into the cached list, which is re-sorted. After `other`
 * or a name `ALREADY_USED` the list reloads.
 */
export function useCreateLabel(): UseMutationResult<
  Label,
  Error,
  CreateLabelInput
> {
  throw new Error('not implemented')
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
  throw new Error('not implemented')
}

/** Deletes a label by ID. A 404 counts as success. On success the label leaves the cached list. */
export function useDeleteLabel(): UseMutationResult<void, Error, string> {
  throw new Error('not implemented')
}
