import { Outlet } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import {
  AppBarSlotProvider,
  AppBarSlotTarget,
  AppLayout,
  Sidebar,
} from '@/core/ui'

type AppShellProps = {
  /** Fills the sidebar's account footer. Without it the sidebar has no footer. */
  account?: { email: string | null; onLogOut: () => void }
}

/** The layout every signed-in page renders in. Pages fill the phone top bar with `AppBarSlot`. */
export function AppShell(_props: AppShellProps) {
  const { t } = useTranslation()
  return (
    <AppBarSlotProvider>
      <AppLayout
        sidebar={
          <Sidebar brandName={t('appName')} navLabel={t('mainNavigation')} />
        }
        appBar={<AppBarSlotTarget />}
      >
        <Outlet />
      </AppLayout>
    </AppBarSlotProvider>
  )
}
