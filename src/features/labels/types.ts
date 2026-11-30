import type { LabelColor } from '@/core/ui'

/** A label as the client uses it. `color` is the lowercase palette name from `core/ui`. */
export type Label = { id: string; name: string; color: LabelColor }

/** A field error from the server, as in shared `api-errors` › Field error codes. */
export type LabelFieldError = {
  field: 'name' | 'color'
  /** REQUIRED, TOO_LONG, INVALID_CHARACTER, ALREADY_USED, or a code this client doesn't know. */
  code: string
  min?: number
  max?: number
}

export type LabelsErrorKind =
  /** 404 */
  | { kind: 'notFound' }
  /** 400 or 409 with field errors */
  | { kind: 'invalid'; fields: LabelFieldError[] }
  /** The session ended during the request. `core/auth` handles the redirect. */
  | { kind: 'sessionEnded' }
  /** Network failure, 5xx and anything else */
  | { kind: 'other' }

/** How a `LabelsDataAccess` call fails. */
export class LabelsError extends Error {
  readonly error: LabelsErrorKind

  constructor(error: LabelsErrorKind) {
    super(`Labels request failed: ${error.kind}`)
    this.name = 'LabelsError'
    this.error = error
  }
}

/** The label calls the Labels page and the picker need. Every method rejects with a `LabelsError`. */
export type LabelsDataAccess = {
  /** Labels in server order (`api-conventions` › Label list order). */
  listLabels(): Promise<Label[]>
  createLabel(input: { name: string; color: LabelColor }): Promise<Label>
  /** Sends only the fields that changed. */
  updateLabel(
    id: string,
    input: { name?: string; color?: LabelColor },
  ): Promise<Label>
  deleteLabel(id: string): Promise<void>
}
