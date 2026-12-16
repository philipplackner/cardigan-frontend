import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

const PASSWORD = 'Correct horse 7'
const REFRESH_PATH = '/api/v1/auth/refresh'
const REFRESH_ROUTE = `**${REFRESH_PATH}`

function uniqueEmail() {
  return `e2e-${randomUUID()}@example.com`
}

function logInForm(page: Page) {
  return page.getByRole('form', { name: 'Log in to Cardigan' })
}

async function expectSignedIn(page: Page, email: string) {
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await expect(page.getByText(email)).toBeVisible()
}

async function register(page: Page): Promise<string> {
  const email = uniqueEmail()
  await page.goto('/register')
  const form = page.getByRole('form', { name: 'Create your account' })
  await form.getByLabel('Email', { exact: true }).fill(email)
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await form.getByLabel('Repeat password', { exact: true }).fill(PASSWORD)
  await form.getByRole('button', { name: 'Create account' }).click()
  await expectSignedIn(page, email)
  return email
}

async function logIn(page: Page, email: string) {
  const form = logInForm(page)
  await form.getByLabel('Email', { exact: true }).fill(email)
  await form.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await form.getByRole('button', { name: 'Log in' }).click()
}

async function logOut(page: Page) {
  await page.getByRole('button', { name: 'Log out' }).click()
}

async function openTwoSignedInTabs(first: Page) {
  const email = await register(first)
  const second = await first.context().newPage()
  await second.goto('/')
  await expectSignedIn(second, email)
  return { second, email }
}

// tests.md: web-auth-connect A58
test('register, reload, log out and log in', async ({ page }) => {
  const email = await register(page)

  await page.reload()
  await expectSignedIn(page, email)

  await logOut(page)
  await expect(logInForm(page)).toBeVisible()

  await logIn(page, email)
  await expectSignedIn(page, email)
})

// tests.md: web-auth-connect A59
test('the refresh cookie is protected and browser storage is empty', async ({
  page,
  context,
}) => {
  const email = await register(page)

  const cookies = await context.cookies()
  expect(
    cookies.find(({ name }) => name === 'cardigan_refresh_token'),
  ).toMatchObject({
    httpOnly: true,
    secure: true,
    sameSite: 'Strict',
    path: '/api/v1/auth',
  })
  const storage = await page.evaluate(async () => ({
    cookie: document.cookie,
    localStorage: Object.entries(localStorage),
    sessionStorage: JSON.stringify(Object.entries(sessionStorage)),
    databases: await indexedDB.databases(),
  }))
  expect(storage.cookie).toBe('')
  expect(storage.localStorage).toEqual([])
  expect(storage.databases).toEqual([])
  expect(storage.sessionStorage).not.toContain(email)
  expect(storage.sessionStorage).not.toMatch(/token|eyJ/i)
})

// tests.md: web-auth-connect A60
test('two tabs reloaded together share one refresh and stay signed in', async ({
  page: first,
  context,
}) => {
  const { second, email } = await openTwoSignedInTabs(first)
  let refreshes = 0
  let releaseAll = () => {}
  const released = new Promise<void>((resolve) => {
    releaseAll = resolve
  })
  await context.route(REFRESH_ROUTE, async (route) => {
    refreshes++
    await released
    await route.continue()
  })

  await Promise.all([first.reload(), second.reload()])
  await expect.poll(() => refreshes).toBeGreaterThan(0)
  // Gives a second refresh the time to be sent, which must not happen.
  await new Promise((resolve) => setTimeout(resolve, 500))
  releaseAll()

  await expectSignedIn(first, email)
  await expectSignedIn(second, email)
  expect(refreshes).toBe(1)

  await context.unroute(REFRESH_ROUTE)
  await first.reload()
  await expectSignedIn(first, email)
})

// tests.md: web-auth-connect A61
test('log out and log in reach the other tab', async ({ page: first }) => {
  const { second, email } = await openTwoSignedInTabs(first)

  await logOut(first)
  await expect(logInForm(second)).toBeVisible()

  await expect(logInForm(first)).toBeVisible()
  await logIn(first, email)
  await expectSignedIn(second, email)
})

// tests.md: web-auth-connect A62
test('a 401 is recovered with the real refresh endpoint', async ({ page }) => {
  const email = await register(page)
  const refreshStatuses: number[] = []
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === REFRESH_PATH)
      refreshStatuses.push(response.status())
  })
  await page.route(
    '**/api/v1/users/me',
    (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          type: 'about:blank',
          title: 'Unauthorized',
          status: 401,
          detail: 'Authentication is required.',
          code: 'UNAUTHENTICATED',
          fieldErrors: [],
        }),
      }),
    { times: 1 },
  )

  await page.reload()

  await expectSignedIn(page, email)
  expect(refreshStatuses).toEqual([200, 200])
})

// tests.md: web-auth-connect A63
test('the app reloads when it is restored from the page cache', async ({
  page,
  context,
}) => {
  await register(page)
  await page.evaluate(() => {
    Object.assign(window, { restoredMarker: true })
  })
  await context.clearCookies()

  await page.evaluate(() => {
    window.dispatchEvent(
      new PageTransitionEvent('pageshow', { persisted: true }),
    )
  })

  await expect(logInForm(page)).toBeVisible()
  expect(await page.evaluate(() => 'restoredMarker' in window)).toBe(false)
})
