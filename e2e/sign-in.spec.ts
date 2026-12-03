// R38 to R43: the sign-in screen, the session, every route refusing without a token, and
// who added and changed a record. Signs in through the stand-in (C18), never Supabase.
import type { Page } from '@playwright/test'
import { allowConsoleError, expect, SESSION_KEY, sessionFor, test, USERS } from './helpers'

const signInHeading = (page: Page) => page.getByRole('heading', { level: 1, name: 'Sign in' })

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

test.describe('signed out', () => {
  test.use({ signedOut: true })

  test('every section and a record page show the sign-in screen', async ({ page }) => {
    for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/deals/3']) {
      await page.goto(path)
      await expect(signInHeading(page)).toBeVisible()
      await expect(page.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)
      expect(new URL(page.url()).pathname).toBe(path)
    }
    await expect(
      page.getByText('No account? Ask whoever runs Accountable to add you.'),
    ).toBeVisible()
  })

  test('every API route answers 401 without a token', async ({ playwright, baseURL }) => {
    const anonymous = await playwright.request.newContext({ baseURL })
    const routes = [
      'GET /api/me',
      'GET /api/organizations',
      'POST /api/organizations',
      'GET /api/organizations/1',
      'PATCH /api/organizations/1',
      'DELETE /api/organizations/1',
      'GET /api/organizations/1/delete-impact',
      'GET /api/contacts',
      'POST /api/contacts',
      'GET /api/contacts/1',
      'PATCH /api/contacts/1',
      'DELETE /api/contacts/1',
      'GET /api/contacts/1/timeline',
      'GET /api/contacts/1/delete-impact',
      'GET /api/deals',
      'POST /api/deals',
      'GET /api/deals/1',
      'PATCH /api/deals/1',
      'DELETE /api/deals/1',
      'GET /api/deals/1/timeline',
      'GET /api/deals/1/delete-impact',
      'POST /api/deals/1/move',
      'GET /api/activities/1',
      'POST /api/activities',
      'PATCH /api/activities/1',
      'DELETE /api/activities/1',
      'GET /api/pipeline',
      'GET /api/dashboard',
    ]
    for (const route of routes) {
      const [method, path] = route.split(' ')
      const response = await anonymous.fetch(path, { method })
      expect(response.status(), route).toBe(401)
      expect(await response.json()).toEqual({ detail: 'Sign in to continue.' })
    }
    expect((await anonymous.get('/api/health')).status()).toBe(200)
    await anonymous.dispose()
  })

  test('a wrong password shows its message', async ({ page }) => {
    allowConsoleError(page, /400 from POST \/api\/test\/auth\/auth\/v1\/token/)
    allowConsoleError(page, /status of 400/)
    await page.goto('/')
    await signIn(page, USERS.sam.email, 'not-the-password')
    await expect(page.getByRole('alert')).toHaveText('Email or password is wrong.')
    await expect(signInHeading(page)).toBeVisible()
  })

  test('signing in opens the page that was asked for, and a reload stays signed in', async ({
    page,
  }) => {
    await page.goto('/deals')
    await signIn(page, USERS.sam.email, USERS.sam.password)
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  })

  test('a broken stored session returns to the sign-in screen', async ({ page }) => {
    allowConsoleError(page, /status of 40[01]/)
    allowConsoleError(page, /40[01] from /)
    await page.addInitScript((key) => {
      const broken = {
        access_token: 'not-a-token',
        refresh_token: 'not-a-refresh-token',
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        user: { id: 'nobody', email: 'sam@example.com' },
      }
      localStorage.setItem(key, JSON.stringify(broken))
    }, SESSION_KEY)
    await page.goto('/contacts')
    await expect(page.getByRole('alert')).toHaveText('Your session has ended. Sign in again.')
    await signIn(page, USERS.sam.email, USERS.sam.password)
    await expect(page.getByRole('heading', { level: 1, name: 'Contacts' })).toBeVisible()
  })
})

test('records show who added them and who last changed them', async ({
  page,
  playwright,
  baseURL,
}) => {
  const alex = await sessionFor(await playwright.request.newContext({ baseURL }), 'alex')
  const asAlex = await playwright.request.newContext({
    baseURL,
    extraHTTPHeaders: { Authorization: `Bearer ${alex.access_token}` },
  })
  const edited = await asAlex.patch('/api/deals/1', { data: { value_cents: 1_900_000 } })
  expect(edited.status()).toBe(200)
  await asAlex.dispose()

  await page.goto('/deals/1')
  await expect(page.getByText(/^Added by Sample data on /)).toBeVisible()
  await expect(page.getByText(/^Last changed by alex on /)).toBeVisible()

  await page.goto('/deals/2')
  await expect(page.getByText(/^Added by Sample data on /)).toBeVisible()
  await expect(page.getByText(/^Last changed by/)).toHaveCount(0)
})

test('an activity logged here shows who added it', async ({ page }) => {
  await page.goto('/contacts/1')
  await page.getByRole('button', { name: 'Log activity' }).click()
  const form = page.getByRole('dialog', { name: 'Log activity' })
  await form.getByLabel('Description').fill('Called about the renewal')
  await form.getByRole('button', { name: 'Save activity' }).click()
  const entry = page.getByTestId('timeline-entry').filter({ hasText: 'Called about the renewal' })
  await expect(entry).toContainText(USERS.sam.name)
  await page.goto('/')
  const recent = page.getByRole('list', { name: 'Recent activity' })
  await expect(
    recent.getByRole('listitem').filter({ hasText: 'Called about the renewal' }),
  ).toContainText(USERS.sam.name)
})

test('Sign out in the user menu shows the sign-in screen, and another tab follows', async ({
  page,
}) => {
  await page.goto('/deals')
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  const other = await page.context().newPage()
  await other.goto('/pipeline')
  await expect(other.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeVisible()

  await page.getByRole('button', { name: USERS.sam.name }).click()
  const menu = page.getByRole('menu')
  await expect(menu.getByText(USERS.sam.email)).toBeVisible()
  const logout = page.waitForResponse((r) => r.url().includes('/auth/v1/logout'))
  await menu.getByRole('menuitem', { name: 'Sign out' }).click()

  await expect(signInHeading(page)).toBeVisible()
  expect((await logout).status()).toBe(204)
  expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)).toBeNull()
  // The ended-session message is only for a session that ended on its own.
  await expect(page.getByText('Your session has ended. Sign in again.')).toHaveCount(0)
  await expect(signInHeading(other)).toBeVisible()
  await expect(other.getByRole('navigation', { name: 'Sections' })).toHaveCount(0)

  // A reload stays signed out.
  await page.reload()
  await expect(signInHeading(page)).toBeVisible()
  await other.close()
})
