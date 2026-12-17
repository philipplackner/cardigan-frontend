import { getRouteApi, Link } from '@tanstack/react-router'
import { createAuthActions, RegisterRoot } from '@/features/auth'

const route = getRouteApi('/register')

export function RegisterPage() {
  const { session } = route.useRouteContext()
  const { redirect } = route.useSearch()
  const { register } = createAuthActions(session)
  return (
    <RegisterRoot
      register={register}
      // connectSession navigates, see LoginPage.
      onRegistered={() => {}}
      renderLogInLink={(label) => (
        <Link to="/login" search={{ redirect }}>
          {label}
        </Link>
      )}
    />
  )
}
