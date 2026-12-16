import { createFileRoute, redirect } from '@tanstack/react-router'
import { redirectParam } from '../auth/redirectTarget'
import { SignedInShell } from '../shell/SignedInShell'

export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context, location }) => {
    const state = await context.session.ensureSession()
    if (state.status === 'signedOut')
      throw redirect({
        to: '/login',
        search: { redirect: redirectParam(location.href) },
      })
  },
  component: SignedInShell,
})
