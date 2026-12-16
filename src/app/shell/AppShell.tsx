import { Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  AppBarSlotProvider,
  AppBarSlotTarget,
  AppLayout,
  Sidebar,
} from '@/core/ui'
import { sidebarAccount } from '@/features/boards'

type AppShellProps = {
  /** Fills the sidebar's account footer. Without it the sidebar has no footer. */
  account?: { email: string | null; onLogOut: () => void }
}

/** The layout every signed-in page renders in. Pages fill the phone top bar with `AppBarSlot`. */
export function AppShell({ account }: AppShellProps) {
  const { t } = useTranslation()
  const { t: tBoards } = useTranslation('boards')
  return (
    <AppBarSlotProvider>
      <AppLayout
        sidebar={
          <Sidebar
            brandName={t('appName')}
            navLabel={t('mainNavigation')}
            account={account && sidebarAccount(account, tBoards)}
          />
        }
        appBar={<AppBarSlotTarget />}
      >
        <Outlet />
      </AppLayout>
    </AppBarSlotProvider>
  )
}
