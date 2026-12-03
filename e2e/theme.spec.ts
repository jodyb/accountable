// R35 to R37: the theme chosen in the user menu applies on every section, the choice survives
// a reload with no flash of the other mode, System follows the device, and overlays and charts
// follow the mode.
import type { Locator, Page } from '@playwright/test'
import { expect, panel, rows, test, toast } from './helpers'

const PAGE_LIGHT = 'rgb(240, 244, 245)'
const PAGE_DARK = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIDNIGHT = 'rgb(7, 59, 76)'

type Choice = 'Light' | 'Dark' | 'System'

const menuButton = (page: Page) => page.getByRole('button', { name: 'Sam Rivera' })
const theme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)
const background = (l: Locator) => l.evaluate((e) => getComputedStyle(e).backgroundColor)

/** Relative luminance of a computed rgb() color, 0 (black) to 1 (white). */
async function luminance(l: Locator): Promise<number> {
  const rgb = (await background(l))
    .match(/\d+(\.\d+)?/g)!
    .slice(0, 3)
    .map(Number)
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
}

async function expectDarkSurface(l: Locator) {
  await expect(l).toBeVisible()
  expect(await luminance(l)).toBeLessThan(0.05)
}

/** Choose a theme in the user menu; the menu closes after the choice. */
async function choose(page: Page, choice: Choice) {
  await menuButton(page).click()
  await page.getByRole('menuitemradio', { name: choice }).click()
  await expect(page.getByRole('menu')).toBeHidden()
}

/** The choice the menu shows as ticked. */
async function ticked(page: Page): Promise<string> {
  await menuButton(page).click()
  const choice = await page.getByRole('menuitemradio', { checked: true }).textContent()
  await page.keyboard.press('Escape')
  return choice ?? ''
}

async function turnOnDark(page: Page) {
  await page.goto('/')
  await expect(page.getByTestId('kpi').first()).toBeVisible()
  await choose(page, 'Dark')
  expect(await theme(page)).toBe('dark')
}

test('follows the device when nothing is stored, with System ticked', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('kpi').first()).toBeVisible()
  expect(await ticked(page)).toBe('System')
  expect(await theme(page)).toBe('light')
  expect(await background(page.locator('body'))).toBe(PAGE_LIGHT)

  // The device changes while the app is open: the app follows at once.
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => theme(page)).toBe('dark')
  expect(await background(page.locator('body'))).toBe(PAGE_DARK)
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(() => theme(page)).toBe('light')
})

test('System opens dark on a dark device, before the app mounts', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await page.route('**/src/main.tsx', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined)
  expect(await theme(page)).toBe('dark')
  expect(await page.evaluate(() => document.getElementById('root')!.childElementCount)).toBe(0)
  release()
  await expect(page.getByTestId('kpi').first()).toBeVisible()
  await page.unroute('**/src/main.tsx')
})

test('a fixed choice stops following the device', async ({ page }) => {
  await page.goto('/')
  await choose(page, 'Light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForTimeout(100)
  expect(await theme(page)).toBe('light')
  await choose(page, 'System')
  expect(await theme(page)).toBe('dark')
})

test('Dark from the menu applies on every section', async ({ page }) => {
  await turnOnDark(page)
  const nav = page.getByRole('navigation', { name: 'Sections' })
  for (const [section, surface] of [
    ['Dashboard', '.panel'],
    ['Organizations', '.panel'],
    ['Contacts', '.panel'],
    ['Deals', '.panel'],
    ['Pipeline', '.card'],
  ] as const) {
    await nav.getByRole('link', { name: section }).click()
    await expect(page.getByRole('heading', { level: 1, name: section })).toBeVisible()
    expect(await theme(page)).toBe('dark')
    expect(await background(page.locator('body'))).toBe(PAGE_DARK)
    expect(await background(page.locator(surface).first())).toBe(BLACK)
  }
})

test('the choice survives a reload and applies before the app mounts', async ({ page }) => {
  await turnOnDark(page)

  // Hold back the app's script so the page is checked before React has run.
  let release!: () => void
  const held = new Promise<void>((r) => (release = r))
  await page.route('**/src/main.tsx', async (route) => {
    await held
    await route.continue()
  })
  // Wait for the new document, so nothing below can read the old page's attribute.
  await page.reload({ waitUntil: 'commit' })
  await page.waitForFunction(() => document.documentElement.dataset.theme !== undefined)
  expect(await theme(page)).toBe('dark')
  expect(await page.evaluate(() => document.getElementById('root')!.childElementCount)).toBe(0)
  release()
  await page.waitForLoadState('load')
  await page.unroute('**/src/main.tsx')

  expect(await ticked(page)).toBe('Dark')
  expect(await background(page.locator('body'))).toBe(PAGE_DARK)
})

test('Light from the menu wins over a dark device, and is remembered too', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await expect.poll(() => theme(page)).toBe('dark')
  await choose(page, 'Light')
  expect(await background(page.locator('body'))).toBe(PAGE_LIGHT)
  await page.reload()
  expect(await theme(page)).toBe('light')
  expect(await ticked(page)).toBe('Light')
})

test('the sign-in screen follows the stored choice', async ({ page }) => {
  await turnOnDark(page)
  await menuButton(page).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(await theme(page)).toBe('dark')
  expect(await background(page.locator('body'))).toBe(PAGE_DARK)
})

test('side panels, dialogs and chart tooltips are dark; toasts stay Midnight', async ({ page }) => {
  await turnOnDark(page)

  const won = page.getByTestId('won-chart')
  const box = (await won.boundingBox())!
  await page.mouse.move(box.x + box.width - 14, box.y + box.height / 2)
  await expectDarkSurface(page.getByTestId('chart-tooltip'))

  await page.getByRole('list', { name: 'Follow-ups' }).getByRole('checkbox').first().check()
  // D6: toasts are Midnight in both modes, so check that rather than "dark".
  const done = toast(page, 'Follow-up marked done.')
  await expect(done).toBeVisible()
  expect(await background(done)).toBe(MIDNIGHT)

  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  await expectDarkSurface(panel(page, 'New contact'))
  await page.keyboard.press('Escape')

  await rows(page)
    .first()
    .getByRole('button', { name: /^Delete / })
    .click()
  await expectDarkSurface(page.getByRole('alertdialog'))
})

test('charts recolor when the mode changes, without a reload', async ({ page }) => {
  await page.goto('/')
  const grid = page.locator('[data-testid="won-chart"] .recharts-cartesian-grid line').first()
  const bar = page.locator('[data-testid="won-chart"] path.recharts-rectangle').first()
  const stroke = () => grid.evaluate((e) => getComputedStyle(e).stroke)
  const fill = () => bar.evaluate((e) => getComputedStyle(e).fill)
  await expect(bar).toBeVisible()
  const [lightGrid, lightBar] = [await stroke(), await fill()]

  await choose(page, 'Dark')
  expect(await stroke()).toBe('rgb(23, 52, 62)')
  expect(await fill()).toBe('rgb(58, 168, 208)')
  expect([lightGrid, lightBar]).toEqual(['rgb(228, 235, 237)', 'rgb(17, 138, 178)'])
})
