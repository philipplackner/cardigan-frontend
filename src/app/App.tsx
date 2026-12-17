import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { queryClient } from '@/core/api/queryClient'
import { createBrowserAuthTabs } from '@/core/auth/authTabs'
import { createSession } from '@/core/auth/createSession'
import { installSession } from '@/core/auth/currentSession'
import { ToastProvider } from '@/core/ui'
import { connectSession } from './auth/connectSession'
import { reloadOnCacheRestore } from './auth/reloadOnCacheRestore'
import { createAppRouter } from './router'

const session = createSession({ tabs: createBrowserAuthTabs() })
installSession(session)
const router = createAppRouter(queryClient, session)
connectSession({ session, router, queryClient })
reloadOnCacheRestore(window, () => window.location.reload())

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
