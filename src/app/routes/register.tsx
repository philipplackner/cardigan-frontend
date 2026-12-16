import { createFileRoute } from '@tanstack/react-router'
import { authSearchSchema, leaveWhenSignedIn } from '../auth/authRoute'
import { RegisterPage } from '../auth/RegisterPage'

export const Route = createFileRoute('/register')({
  validateSearch: authSearchSchema,
  beforeLoad: ({ context, search }) =>
    leaveWhenSignedIn(context.session, search.redirect),
  component: RegisterPage,
})
