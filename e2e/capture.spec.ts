// Takes screenshots of the sign-in screen, search results and user menu in both modes, for
// docs/changes/multi-user/. Skipped unless CAPTURE=1, so `npm test` never rewrites them:
//   CAPTURE=1 npx playwright test capture
import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

const OUT = 'docs/changes/multi-user' // Playwright runs from the repo root

test.skip(process.env.CAPTURE !== '1', 'set CAPTURE=1 to retake the screenshots')

async function shoot(page: Page, name: string) {
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `${OUT}/${name}.png` })
}

for (const mode of ['light', 'dark'] as const) {
  test.describe(`${mode} mode`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.addInitScript((m) => localStorage.setItem('accountable.mode', m), mode)
    })

    test.describe('signed out', () => {
      test.use({ signedOut: true })
      test(`capture the sign-in screen in ${mode} mode`, async ({ page }) => {
        await page.goto('/')
        await expect(page.getByRole('heading', { level: 1, name: 'Sign in' })).toBeVisible()
        await shoot(page, `sign-in-${mode}`)
      })
    })

    test(`capture search results in ${mode} mode`, async ({ page }) => {
      await page.goto('/')
      await expect(page.getByTestId('kpi').first()).toBeVisible()
      await page.getByRole('combobox', { name: 'Search' }).fill('arc')
      await expect(page.getByRole('listbox', { name: 'Search results' })).toBeVisible()
      await page.keyboard.press('ArrowDown')
      await shoot(page, `search-${mode}`)
    })

    test(`capture the user menu in ${mode} mode`, async ({ page }) => {
      await page.goto('/deals/18')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await page.getByRole('button', { name: 'Sam Rivera' }).click()
      await expect(page.getByRole('menu')).toBeVisible()
      await shoot(page, `menu-${mode}`)
    })
  })
}
