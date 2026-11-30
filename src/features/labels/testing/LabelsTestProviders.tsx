import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { createTestQueryClient } from '@/core/api/queryClient'
import { AppBarSlotProvider, AppBarSlotTarget, ToastProvider } from '@/core/ui'
import { LabelsDataAccessProvider } from '../api/LabelsDataAccessProvider'
import type { LabelsDataAccess } from '../types'

type LabelsTestProvidersProps = {
  dataAccess: LabelsDataAccess
  /** A test QueryClient is created when left out. */
  queryClient?: QueryClient
  children: ReactNode
}

/**
 * The providers the app layer puts around the labels feature, for tests. The phone app bar renders
 * into an element with the test id `app-bar`; everything else renders inside `main`.
 */
export function LabelsTestProviders({
  dataAccess,
  queryClient,
  children,
}: LabelsTestProvidersProps) {
  const [ownClient] = useState(createTestQueryClient)
  return (
    <QueryClientProvider client={queryClient ?? ownClient}>
      <LabelsDataAccessProvider dataAccess={dataAccess}>
        <ToastProvider closeLabel="Close">
          <AppBarSlotProvider>
            <div data-testid="app-bar">
              <AppBarSlotTarget />
            </div>
            <main>{children}</main>
          </AppBarSlotProvider>
        </ToastProvider>
      </LabelsDataAccessProvider>
    </QueryClientProvider>
  )
}
