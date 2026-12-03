import { onTestFinished } from 'vitest'

export type RecordedKeyDown = { key: string; defaultPrevented: boolean }

/**
 * Records every keydown that bubbles up to the document, with whether a handler prevented its
 * default, until the test ends.
 */
export function recordKeyDowns(): RecordedKeyDown[] {
  const records: RecordedKeyDown[] = []
  const record = (event: KeyboardEvent) =>
    records.push({ key: event.key, defaultPrevented: event.defaultPrevented })
  document.addEventListener('keydown', record)
  onTestFinished(() => document.removeEventListener('keydown', record))
  return records
}
