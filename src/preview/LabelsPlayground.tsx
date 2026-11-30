import { QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { createQueryClient } from '@/core/api/queryClient'
import { AppBarSlotProvider, AppBarSlotTarget, AppLayout } from '@/core/ui'
import {
  createInMemoryLabelsDataAccess,
  LabelsDataAccessProvider,
  LabelsField,
  LabelsPageRoot,
  sampleLabels,
  type Label,
  type LabelsErrorKind,
  type LabelsMethod,
} from '@/features/labels'

const DELAY_MS = 800

const FAILURES: {
  label: string
  method: LabelsMethod
  error: LabelsErrorKind
}[] = [
  { label: 'Load: offline', method: 'listLabels', error: { kind: 'other' } },
  { label: 'Create: offline', method: 'createLabel', error: { kind: 'other' } },
  {
    label: 'Create: name too long (server)',
    method: 'createLabel',
    error: {
      kind: 'invalid',
      fields: [{ field: 'name', code: 'TOO_LONG', max: 30 }],
    },
  },
  {
    label: 'Create: session ended',
    method: 'createLabel',
    error: { kind: 'sessionEnded' },
  },
  { label: 'Save: offline', method: 'updateLabel', error: { kind: 'other' } },
  {
    label: 'Save: not found',
    method: 'updateLabel',
    error: { kind: 'notFound' },
  },
  { label: 'Delete: offline', method: 'deleteLabel', error: { kind: 'other' } },
  {
    label: 'Delete: not found',
    method: 'deleteLabel',
    error: { kind: 'notFound' },
  },
]

/** Dev-only: the Labels page and a Labels field host over an in-memory backend with a delay. */
export function LabelsPlayground() {
  const [queryClient] = useState(createQueryClient)
  const [dataAccess] = useState(() =>
    createInMemoryLabelsDataAccess(sampleLabels, { delayMs: DELAY_MS }),
  )
  const [selected, setSelected] = useState<Label[]>([])
  const [isFieldDisabled, setIsFieldDisabled] = useState(false)
  const [log, setLog] = useState<string[]>([])
  const addLog = (line: string) =>
    setLog((lines) => [line, ...lines].slice(0, 8))

  return (
    <QueryClientProvider client={queryClient}>
      <LabelsDataAccessProvider dataAccess={dataAccess}>
        <AppBarSlotProvider>
          <AppLayout sidebar={<div />} appBar={<AppBarSlotTarget />}>
            <LabelsPageRoot onBack={() => addLog('back')} />
          </AppLayout>
          <section
            aria-label="Labels field"
            className="fixed bottom-8 left-8 z-40 flex max-w-[360px] flex-col gap-8 rounded-8 border border-border bg-background-surface p-12 shadow-popover"
          >
            <span className="type-sans-12.5-medium-100 text-text-muted">
              Labels field (card detail slot)
            </span>
            <LabelsField
              labels={selected}
              disabled={isFieldDisabled}
              onChange={(labels) => {
                addLog(
                  `onChange: ${labels.map((each) => each.name).join(', ') || '(none)'}`,
                )
                setSelected(labels)
              }}
              onManageLabels={() => addLog('manage labels')}
            />
          </section>
        </AppBarSlotProvider>
      </LabelsDataAccessProvider>
      <details className="fixed right-8 bottom-8 z-40 max-h-[80dvh] max-w-[300px] overflow-auto rounded-8 border border-border bg-background-surface p-8 type-sans-12-regular-145 text-text-primary shadow-popover">
        <summary>Dev controls</summary>
        <div className="flex flex-col items-start gap-6 pt-8">
          <button
            type="button"
            className="text-accent"
            onClick={() => {
              dataAccess.reset([])
              addLog('server list emptied (reload or reopen to see it)')
            }}
          >
            Empty the list
          </button>
          <button
            type="button"
            className="text-accent"
            onClick={() => {
              dataAccess.reset(sampleLabels)
              addLog('server list reset to the samples')
            }}
          >
            Reset to the sample labels
          </button>
          <button
            type="button"
            className="text-accent"
            onClick={() => {
              dataAccess.applyThenFailNextCreate()
              addLog('next create is stored, then its response is lost')
            }}
          >
            Create: lose the response
          </button>
          <label className="flex items-center gap-6">
            <input
              type="checkbox"
              checked={isFieldDisabled}
              onChange={(event) => setIsFieldDisabled(event.target.checked)}
            />
            Disable the Labels field
          </label>
          <p className="text-text-muted">Fail the next call</p>
          {FAILURES.map(({ label, method, error }) => (
            <button
              key={label}
              type="button"
              className="text-accent"
              onClick={() => {
                dataAccess.failNext(method, error)
                addLog(`next ${method} fails: ${error.kind}`)
              }}
            >
              {label}
            </button>
          ))}
          <ul className="flex flex-col gap-2 pt-6 text-text-muted">
            {log.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </div>
      </details>
    </QueryClientProvider>
  )
}
