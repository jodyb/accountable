// R37: light mode looks exactly as it did before dark mode was added, apart from the top bar.
// Compares the computed colors of every visible element with light-baseline.json.
// Computed colors, not screenshots, because fonts render differently on macOS and in CI.
// To re-record (only when a light color is meant to change): RECORD_LIGHT=1 npx playwright test light-unchanged
import { readFileSync, writeFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, panel, rows, test, toast } from './helpers'

type Colors = Record<string, string>
type Baseline = Record<string, Colors>
/** On disk, each distinct set of colors is stored once and elements refer to it by index. */
type BaselineFile = { colors: string[]; states: Record<string, Record<string, number>> }

const BASELINE = 'e2e/light-baseline.json' // Playwright runs from the repo root
const recording = process.env.RECORD_LIGHT === '1'
const recorded: Baseline = {}

function readBaseline(): Baseline {
  const file = JSON.parse(readFileSync(BASELINE, 'utf8')) as BaselineFile
  const mapValues = <A, B>(o: Record<string, A>, f: (a: A) => B) =>
    Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)]))
  return mapValues(file.states, (els) => mapValues(els, (i) => file.colors[i]))
}

function writeBaseline(baseline: Baseline) {
  const colors = [...new Set(Object.values(baseline).flatMap(Object.values))].sort()
  const index = new Map(colors.map((c, i) => [c, i]))
  const states = Object.fromEntries(
    Object.entries(baseline).map(([state, els]) => [
      state,
      Object.fromEntries(Object.entries(els).map(([path, c]) => [path, index.get(c)!])),
    ]),
  )
  writeFileSync(BASELINE, JSON.stringify({ colors, states } satisfies BaselineFile) + '\n')
}

/** Every visible element's colors, keyed by its tag path from <body> ("tag:n" for the nth of its tag). */
function snapshot(page: Page): Promise<Colors> {
  return page.evaluate(() => {
    const props = [
      'color',
      'background-color',
      'border-color',
      'outline-color',
      'box-shadow',
      'fill',
      'stroke',
    ]
    const pathOf = (el: Element): string => {
      const parts: string[] = []
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
        const same = [...(e.parentElement?.children ?? [])].filter((s) => s.tagName === e!.tagName)
        const n = same.indexOf(e) + 1
        parts.unshift(e.tagName.toLowerCase() + (n > 1 ? `:${n}` : ''))
      }
      return parts.join('>')
    }
    const out: Record<string, string> = {}
    for (const el of document.body.querySelectorAll('*')) {
      if (!el.checkVisibility()) continue
      const cs = getComputedStyle(el)
      out[pathOf(el)] = props.map((p) => cs.getPropertyValue(p)).join(' | ')
    }
    return out
  })
}

async function check(page: Page, state: string) {
  await page.evaluate(() => document.fonts.ready)
  const now = await snapshot(page)
  if (recording) {
    recorded[state] = now
    return
  }
  const before = readBaseline()[state]
  expect(before, `baseline has "${state}"`).toBeDefined()
  const changed = Object.entries(before)
    .filter(([path, colors]) => now[path] !== colors)
    .map(([path, colors]) => ({ path, before: colors, now: now[path] ?? '(missing)' }))
  expect(changed, `light colors changed on "${state}"`).toEqual([])
}

test.afterAll(() => {
  if (recording) writeBaseline(recorded)
})

const pages = [
  ['dashboard', '/', 'Dashboard'],
  ['organizations', '/organizations', 'Organizations'],
  ['contacts', '/contacts', 'Contacts'],
  ['deals', '/deals', 'Deals'],
  ['pipeline', '/pipeline', 'Pipeline'],
] as const

for (const [state, path, title] of pages) {
  test(`light colors are unchanged: ${state}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await check(page, state)
  })
}

test('light colors are unchanged: record pages', async ({ page }) => {
  for (const kind of ['organizations', 'contacts', 'deals']) {
    await page.goto(`/${kind}/1`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.waitForLoadState('networkidle')
    await check(page, `${kind}/1`)
  }
})

test('light colors are unchanged: side panel, dialog and toast', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  await expect(panel(page, 'New contact')).toBeVisible()
  await check(page, 'side panel')

  await page.goto('/deals')
  await rows(page)
    .first()
    .getByRole('button', { name: /^Delete / })
    .click()
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await check(page, 'delete dialog')

  await page.goto('/')
  await page.getByRole('list', { name: 'Follow-ups' }).getByRole('checkbox').first().check()
  await expect(toast(page, 'Follow-up marked done.')).toBeVisible()
  await check(page, 'toast')
})

test.describe('signed out', () => {
  test.use({ signedOut: true })
  test('light colors are unchanged: sign-in screen', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
    await check(page, 'sign-in')
  })
})

test('light colors are unchanged: search results and user menu', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('kpi').first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Search' }).fill('arc')
  await expect(page.getByRole('listbox', { name: 'Search results' })).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await check(page, 'search results')

  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Sam Rivera' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await check(page, 'user menu')
})
