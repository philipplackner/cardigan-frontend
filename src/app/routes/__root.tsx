import { createRootRouteWithContext } from '@tanstack/react-router'
import { BlankPage } from '../BlankPage'
import { RootLayout } from '../RootLayout'
import type { RouterContext } from '../router'

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
  notFoundComponent: BlankPage,
})
