import { QueryClientProvider } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { createQueryClient } from '@/core/api/queryClient'
import { AppLayout } from '@/core/ui'
import {
  CardDetailRoot,
  CardsDataAccessProvider,
  createInMemoryCardsDataAccess,
  FakeLabelsField,
  sampleBoardId,
  sampleCard,
  samplePlace,
  type CardDetailLeaveGuard,
  type CardsErrorKind,
  type CardsMethod,
} from '@/features/cards'

const DELAY_MS = 800

const METHODS: CardsMethod[] = ['loadCard', 'updateCard', 'deleteCard']

const FAILURES: {
  label: string
  method: CardsMethod
  error: CardsErrorKind
}[] = [
  ...METHODS.map((method) => ({
    label: `${method}: network`,
    method,
    error: { kind: 'other' } as const,
  })),
  ...METHODS.map((method) => ({
    label: `${method}: 404`,
    method,
    error: { kind: 'notFound' } as const,
  })),
  {
    label: 'updateCard: title too long (server)',
    method: 'updateCard',
    error: {
      kind: 'invalid',
      fields: [{ field: 'title', code: 'TOO_LONG', max: 200 }],
    },
  },
  {
    label: 'updateCard: unknown field code',
    method: 'updateCard',
    error: {
      kind: 'invalid',
      fields: [{ field: 'title', code: 'SOMETHING_NEW' }],
    },
  },
]

/** Dev-only: the card detail in the panel slot over an in-memory backend with a delay. */
export function CardDetailPlayground() {
  const [queryClient] = useState(createQueryClient)
  const [dataAccess] = useState(() =>
    createInMemoryCardsDataAccess({ delayMs: DELAY_MS }),
  )
  const [openCount, setOpenCount] = useState(1)
  const [isOpen, setIsOpen] = useState(true)
  const [held, setHeld] = useState<
    { method: CardsMethod; release: () => void }[]
  >([])
  const [log, setLog] = useState<string[]>([])
  const guardRef = useRef<CardDetailLeaveGuard>(null)
  const addLog = (line: string) =>
    setLog((lines) => [line, ...lines].slice(0, 8))
  const close = (line: string) => {
    addLog(line)
    setIsOpen(false)
  }
  const open = () => {
    setOpenCount((count) => count + 1)
    setIsOpen(true)
  }

  return (
    <QueryClientProvider client={queryClient}>
      <CardsDataAccessProvider dataAccess={dataAccess}>
        <AppLayout
          sidebar={<div />}
          appBar={<div />}
          panel={
            isOpen ? (
              <CardDetailRoot
                key={`${sampleBoardId}/${sampleCard.id}/${openCount}`}
                boardId={sampleBoardId}
                cardId={sampleCard.id}
                place={samplePlace}
                leaveGuardRef={guardRef}
                renderLabelsField={(props) => <FakeLabelsField {...props} />}
                onClose={() => close('onClose')}
                onSaved={(card) => close(`onSaved: ${card.title}`)}
                onDeleted={(cardId) => close(`onDeleted: ${cardId}`)}
                onGone={(cardId) => close(`onGone: ${cardId}`)}
              />
            ) : undefined
          }
        >
          <div className="flex flex-col items-start gap-8 p-24">
            <button
              type="button"
              data-card-detail-ignore-outside
              className="text-accent"
              onClick={async () => {
                if (isOpen && !(await guardRef.current?.requestLeave())) {
                  addLog('leave refused')
                  return
                }
                open()
              }}
            >
              Open CRD-109
            </button>
          </div>
        </AppLayout>
      </CardsDataAccessProvider>
      <details className="fixed bottom-8 left-8 z-50 max-h-[80dvh] max-w-[300px] overflow-auto rounded-8 border border-border bg-background-surface p-8 type-sans-12-regular-145 text-text-primary shadow-popover">
        <summary>Dev controls</summary>
        <div
          data-card-detail-ignore-outside
          className="flex flex-col items-start gap-6 pt-8"
        >
          <p className="text-text-muted">Hold the next call</p>
          {METHODS.map((method) => (
            <button
              key={method}
              type="button"
              className="text-accent"
              onClick={() => {
                const release = dataAccess.holdNext(method)
                setHeld((list) => [...list, { method, release }])
                addLog(`next ${method} is held`)
              }}
            >
              Hold {method}
            </button>
          ))}
          {held.map(({ method, release }, index) => (
            <button
              key={index}
              type="button"
              className="text-accent"
              onClick={() => {
                release()
                setHeld((list) => list.filter((_, other) => other !== index))
                addLog(`${method} released`)
              }}
            >
              Release {method}
            </button>
          ))}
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
