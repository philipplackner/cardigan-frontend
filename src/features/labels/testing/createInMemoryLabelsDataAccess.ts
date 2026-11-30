import { compareFoldedNames, foldCase } from '@/core/utils/foldCase'
import {
  LabelsError,
  type Label,
  type LabelFieldError,
  type LabelsDataAccess,
  type LabelsErrorKind,
} from '../types'
import { checkLabelName, LABEL_NAME_MAX } from '../utils/labelName'
import { sampleLabels } from './sampleLabels'

export type LabelsMethod = keyof LabelsDataAccess

type InMemoryOptions = {
  /** Delay before every call resolves, for the preview page. */
  delayMs?: number
}

/**
 * A `LabelsDataAccess` for tests and the preview page that keeps labels in memory and behaves like the
 * backend: list order by folded name, name rules, duplicate names after case folding and not found.
 * Controls make the next call fail, apply a create and lose its response, or wait until released.
 */
export type InMemoryLabelsDataAccess = LabelsDataAccess & {
  /** Replaces the stored labels. */
  reset(labels: readonly Label[]): void
  /** Copies of the stored labels in list order. */
  labels(): Label[]
  /** The next call of `method` rejects with `error` without changing anything. */
  failNext(method: LabelsMethod, error: LabelsErrorKind): void
  /** The next create is stored and then rejects with `other`, like a lost response. */
  applyThenFailNextCreate(): void
  /** The next call of `method` waits until the returned function is called. */
  holdNext(method: LabelsMethod): () => void
  /** How often `method` was called, including calls that failed or are still held. */
  calls(method: LabelsMethod): number
}

const copy = (label: Label): Label => ({ ...label })

const byName = (a: Label, b: Label) => compareFoldedNames(a.name, b.name)

function nameFieldError(name: string): LabelFieldError | null {
  const { error } = checkLabelName(name)
  if (!error) return null
  if (error === 'EMPTY') return { field: 'name', code: 'REQUIRED' }
  if (error === 'TOO_LONG') {
    return { field: 'name', code: 'TOO_LONG', max: LABEL_NAME_MAX }
  }
  return { field: 'name', code: error }
}

const invalid = (field: LabelFieldError) =>
  new LabelsError({ kind: 'invalid', fields: [field] })

export function createInMemoryLabelsDataAccess(
  seed: readonly Label[] = sampleLabels,
  { delayMs = 0 }: InMemoryOptions = {},
): InMemoryLabelsDataAccess {
  let stored = seed.map(copy)
  const failures = new Map<LabelsMethod, LabelsErrorKind>()
  const holds = new Map<LabelsMethod, Promise<void>>()
  const callCounts = new Map<LabelsMethod, number>()
  let loseNextCreateResponse = false
  let nextId = 1

  async function start(method: LabelsMethod) {
    callCounts.set(method, (callCounts.get(method) ?? 0) + 1)
    const hold = holds.get(method)
    holds.delete(method)
    if (hold) await hold
    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
    const failure = failures.get(method)
    failures.delete(method)
    if (failure) throw new LabelsError(failure)
  }

  const ordered = () => [...stored].sort(byName).map(copy)

  function checkName(name: string, exceptId?: string): string {
    const fieldError = nameFieldError(name)
    if (fieldError) throw invalid(fieldError)
    const value = checkLabelName(name).value
    const folded = foldCase(value)
    const clash = stored.some(
      (label) => label.id !== exceptId && foldCase(label.name) === folded,
    )
    if (clash) throw invalid({ field: 'name', code: 'ALREADY_USED' })
    return value
  }

  return {
    reset(labels) {
      stored = labels.map(copy)
    },
    labels: ordered,
    failNext(method, error) {
      failures.set(method, error)
    },
    applyThenFailNextCreate() {
      loseNextCreateResponse = true
    },
    holdNext(method) {
      let release!: () => void
      holds.set(method, new Promise<void>((resolve) => (release = resolve)))
      return () => release()
    },
    calls: (method) => callCounts.get(method) ?? 0,

    async listLabels() {
      await start('listLabels')
      return ordered()
    },

    async createLabel({ name, color }) {
      await start('createLabel')
      const label: Label = {
        id: `20000000-0000-4000-8000-${String(nextId++).padStart(12, '0')}`,
        name: checkName(name),
        color,
      }
      stored = [...stored, label]
      if (loseNextCreateResponse) {
        loseNextCreateResponse = false
        throw new LabelsError({ kind: 'other' })
      }
      return copy(label)
    },

    async updateLabel(id, input) {
      await start('updateLabel')
      const label = stored.find((candidate) => candidate.id === id)
      if (!label) throw new LabelsError({ kind: 'notFound' })
      const updated: Label = {
        ...label,
        ...(input.name !== undefined && { name: checkName(input.name, id) }),
        ...(input.color !== undefined && { color: input.color }),
      }
      stored = stored.map((candidate) =>
        candidate.id === id ? updated : candidate,
      )
      return copy(updated)
    },

    async deleteLabel(id) {
      await start('deleteLabel')
      if (!stored.some((label) => label.id === id)) {
        throw new LabelsError({ kind: 'notFound' })
      }
      stored = stored.filter((label) => label.id !== id)
    },
  }
}
