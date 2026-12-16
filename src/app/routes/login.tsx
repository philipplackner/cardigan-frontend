import { createFileRoute } from '@tanstack/react-router'
import { authSearchSchema, leaveWhenSignedIn } from '../auth/authRoute'
import { LoginPage } from '../auth/LoginPage'

export const Route = createFileRoute('/login')({
  validateSearch: authSearchSchema,
  beforeLoad: ({ context, search }) =>
    leaveWhenSignedIn(context.session, search.redirect),
  onLeave: ({ context }) => context.session.forgetExpiry(),
  component: LoginPage,
})
