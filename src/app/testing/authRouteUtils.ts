import { waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect } from 'vitest'
import { z } from 'zod'
import type { CurrentUserDto } from '@/core/api/generated/types.gen'
import { requestJson } from '@/core/api/httpClient'
import {
  ann,
  answers,
  CURRENT_USER,
  REFRESH,
  type FakeBackend,
} from '@/core/auth/testing/authHandlers'
import { renderAppAt } from './renderAppAt'

type RenderedApp = Pick<
  ReturnType<typeof renderAppAt>,
  'container' | 'queryClient'
> & {
  router: { state: { location: { href: string; search: unknown } } }
}

export const SESSION_EXPIRED =
  'Your session has expired. Log in again to continue.'
export const GENERAL_FAILURE =
  "Couldn't reach Cardigan. Check your connection and try again."

export const VALID_PASSWORD = 'Correct horse 7'

const LOG_IN_TITLE = 'Log in to Cardigan'
const REGISTER_TITLE = 'Create your account'

/** Path, query string and hash. */
export function urlOf(app: RenderedApp): string {
  return app.router.state.location.href
}

export function redirectOf(app: RenderedApp): unknown {
  return (app.router.state.location.search as { redirect?: unknown }).redirect
}

/** `/login` or `/register` with a percent-encoded `redirect`. */
export function withRedirect(path: string, redirect: string): string {
  return `${path}?redirect=${encodeURIComponent(redirect)}`
}

export function viewOf(app: RenderedApp) {
  const view = within(app.container)
  return {
    ...view,
    navigation: () => view.queryByRole('navigation', { name: 'Main' }),
    anyForm: () => view.queryByRole('form'),
    logInForm: () => view.queryByRole('form', { name: LOG_IN_TITLE }),
    registerForm: () => view.queryByRole('form', { name: REGISTER_TITLE }),
    sessionExpiredBanner: () => view.queryByRole('status'),
    errorBanner: () => view.queryByRole('alert'),
  }
}

export async function expectLogInShows(app: RenderedApp) {
  await waitFor(() => expect(viewOf(app).logInForm()).not.toBeNull())
  expect(viewOf(app).navigation()).toBeNull()
}

export async function expectAppShellShows(app: RenderedApp) {
  await waitFor(() => expect(viewOf(app).navigation()).not.toBeNull())
  expect(viewOf(app).anyForm()).toBeNull()
}

export function expectNoBanner(app: RenderedApp) {
  expect(viewOf(app).sessionExpiredBanner()).toBeNull()
  expect(viewOf(app).errorBanner()).toBeNull()
}

async function fill(form: HTMLElement, label: string, value: string) {
  const user = userEvent.setup()
  await user.click(within(form).getByLabelText(label))
  await user.paste(value)
}

type Input = { email?: string; password?: string }

export async function fillLogIn(
  app: RenderedApp,
  { email = 'ann@example.com', password = VALID_PASSWORD }: Input = {},
) {
  const form = await viewOf(app).findByRole('form', { name: LOG_IN_TITLE })
  await fill(form, 'Email', email)
  await fill(form, 'Password', password)
}

export async function pressLogIn(app: RenderedApp) {
  await userEvent.click(viewOf(app).getByRole('button', { name: 'Log in' }))
}

/** Fills in the log in form and submits it. */
export async function submitLogIn(app: RenderedApp, input?: Input) {
  await fillLogIn(app, input)
  await pressLogIn(app)
}

/** Fills in the register form and submits it. */
export async function submitRegister(
  app: RenderedApp,
  { email = 'ann@example.com', password = VALID_PASSWORD }: Input = {},
) {
  const form = await viewOf(app).findByRole('form', { name: REGISTER_TITLE })
  await fill(form, 'Email', email)
  await fill(form, 'Password', password)
  await fill(form, 'Repeat password', password)
  await userEvent.click(
    within(form).getByRole('button', { name: 'Create account' }),
  )
}

export async function pressLogOut(app: RenderedApp) {
  await userEvent.click(viewOf(app).getByRole('button', { name: 'Log out' }))
}

export async function followLink(app: RenderedApp, name: string) {
  await userEvent.click(await viewOf(app).findByRole('link', { name }))
}

/** Sends `GET /boards` from the tab rendered last. */
export function probe(): Promise<unknown> {
  return requestJson('GET', '/boards', z.unknown())
}

/** Loads `path` through the query cache, with the path as its key. */
export function loadQuery(
  app: RenderedApp,
  path: `/${string}`,
): Promise<unknown> {
  return app.queryClient.fetchQuery({
    queryKey: [path],
    queryFn: () => requestJson('GET', path, z.unknown()),
  })
}

export function cachedQuery(app: RenderedApp, path: `/${string}`): unknown {
  return app.queryClient.getQueryData([path])
}

type SignedInOptions = Parameters<typeof renderAppAt>[1] & {
  accessToken?: string
  user?: CurrentUserDto
}

/** Answers the next page load like for a signed-in user. */
export function answerSignedInPageLoad(
  backend: FakeBackend,
  { accessToken = 'access-1', user = ann }: SignedInOptions = {},
) {
  backend.next(REFRESH, answers.tokens(accessToken))
  backend.next(CURRENT_USER, answers.json(user))
}

/** Waits until the sidebar shows `user`. Request counts start after that. */
export async function waitForSignedIn(
  app: RenderedApp,
  backend: FakeBackend,
  user: CurrentUserDto = ann,
) {
  await viewOf(app).findByText(user.email)
  backend.forgetRequests()
}

/** Renders the app for a signed-in user and waits for the email. Request counts start after that. */
export async function openSignedIn(
  backend: FakeBackend,
  path = '/',
  options: SignedInOptions = {},
) {
  answerSignedInPageLoad(backend, options)
  const app = renderAppAt(path, options)
  await waitForSignedIn(app, backend, options.user)
  return app
}

/** Renders the app without a session and waits for the form. Request counts start after that. */
export async function openSignedOut(
  backend: FakeBackend,
  path: string,
  options: Parameters<typeof renderAppAt>[1] = {},
) {
  backend.next(REFRESH, answers.rejectedRefresh())
  const app = renderAppAt(path, options)
  await viewOf(app).findByRole('form')
  backend.forgetRequests()
  return app
}
