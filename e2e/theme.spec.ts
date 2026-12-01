// R35 to R37: the Dark mode switch changes the mode on every section, the choice
// survives a reload with no flash of light mode, and overlays and charts follow it.
import type { Locator, Page } from '@playwright/test'
import { expect, panel, rows, test, toast } from './helpers'

const PAGE_LIGHT = 'rgb(240, 244, 245)'
const PAGE_DARK = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIDNIGHT = 'rgb(7, 59, 76)'

const modeSwitch = (page: Page) => page.getByRole('switch', { name: 'Dark mode' })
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

async function turnOnDark(page: Page) {
  await page.goto('/')
  await expect(page.getByTestId('kpi').first()).toBeVisible()
  await modeSwitch(page).click()
  await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'true')
}

test('opens in light mode when nothing is stored', async ({ page }) => {
  await page.goto('/')
  await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'false')
  expect(await theme(page)).toBe('light')
  expect(await background(page.locator('body'))).toBe(PAGE_LIGHT)
})

test('the switch turns on dark mode on every section', async ({ page }) => {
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

  await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'true')
  expect(await background(page.locator('body'))).toBe(PAGE_DARK)
})

test('turning the switch off returns to light, and that is remembered too', async ({ page }) => {
  await turnOnDark(page)
  await modeSwitch(page).click()
  await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'false')
  expect(await background(page.locator('body'))).toBe(PAGE_LIGHT)
  await page.reload()
  await expect(modeSwitch(page)).toHaveAttribute('aria-checked', 'false')
  expect(await theme(page)).toBe('light')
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

  await modeSwitch(page).click()
  expect(await stroke()).toBe('rgb(23, 52, 62)')
  expect(await fill()).toBe('rgb(58, 168, 208)')
  expect([lightGrid, lightBar]).toEqual(['rgb(228, 235, 237)', 'rgb(17, 138, 178)'])
})
