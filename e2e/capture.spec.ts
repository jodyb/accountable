// Takes the dashboard and pipeline screenshots in both modes for docs/changes/dark-mode/.
// Skipped unless CAPTURE=1, so `npm test` never rewrites them:
//   CAPTURE=1 npx playwright test capture
import { expect, test } from './helpers'

const OUT = 'docs/changes/dark-mode' // Playwright runs from the repo root

test.skip(process.env.CAPTURE !== '1', 'set CAPTURE=1 to retake the screenshots')

for (const mode of ['light', 'dark'] as const) {
  for (const [name, path, ready] of [
    ['dashboard', '/', 'kpi'],
    ['pipeline', '/pipeline', 'deal-card'],
  ] as const) {
    test(`capture ${name} in ${mode} mode`, async ({ page }) => {
      await page.addInitScript((m) => localStorage.setItem('accountable.mode', m), mode)
      await page.goto(path)
      await expect(page.getByTestId(ready).first()).toBeVisible()
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => document.fonts.ready)
      // A viewport as tall as the page, since the sticky sidebar is one viewport high.
      const height = await page.evaluate(() => document.documentElement.scrollHeight)
      await page.setViewportSize({ width: 1440, height })
      await page.screenshot({ path: `${OUT}/${name}-${mode}.png` })
    })
  }
}
