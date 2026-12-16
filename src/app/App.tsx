import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { queryClient } from '@/core/api/queryClient'
import type { Session } from '@/core/auth/createSession'
import { ToastProvider } from '@/core/ui'
import { createAppRouter } from './router'

// Placeholder until the real session is created here. No route reads it yet.
const session = {} as Session
const router = createAppRouter(queryClient, session)

export function App() {
  const { t } = useTranslation()
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider closeLabel={t('close')}>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>
  )
}
