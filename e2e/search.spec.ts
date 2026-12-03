// R45, R46: the top bar's search finds organizations, contacts and deals by part of a name.
import type { Page } from '@playwright/test'
import { expect, test } from './helpers'

const box = (page: Page) => page.getByRole('combobox', { name: 'Search' })
const results = (page: Page) => page.getByRole('listbox', { name: 'Search results' })

async function searchFor(page: Page, text: string) {
  await box(page).fill(text)
  await expect(results(page)).toBeVisible()
}

test('part of a name in mixed case finds an organization, a contact and a deal', async ({
  page,
}) => {
  await page.goto('/')
  await searchFor(page, 'aRC')
  const groups = results(page).getByRole('group')
  await expect(groups).toHaveCount(3)
  await expect(groups.nth(0)).toContainText('Organizations')
  const names = (i: number) => groups.nth(i).getByRole('option').locator('.sr-name')
  await expect(names(0)).toHaveText(['Fernhill Architects'])
  await expect(names(1)).toHaveText(['Marcus Hale'])
  await expect(names(2)).toHaveText(['Imaging archive'])
  await expect(groups.nth(0).locator('b')).toHaveText('Arc')
})

test('Enter or a click opens each kind of record and clears the box', async ({ page }) => {
  await page.goto('/')
  await searchFor(page, 'aRC')
  await box(page).press('Enter') // the first option, the organization
  await expect(page.getByRole('heading', { level: 1, name: 'Fernhill Architects' })).toBeVisible()
  await expect(box(page)).toHaveValue('')
  await expect(results(page)).toBeHidden()

  await searchFor(page, 'arc')
  await box(page).press('ArrowDown')
  await box(page).press('ArrowDown')
  await box(page).press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Marcus Hale' })).toBeVisible()

  await searchFor(page, 'ARC')
  await page.getByRole('option').filter({ hasText: 'Imaging archive' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Imaging archive' })).toBeVisible()
})

test('"/" puts the cursor in the box', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.getByRole('heading', { level: 1, name: 'Deals' })).toBeVisible()
  await page.locator('body').click()
  await page.keyboard.press('/')
  await expect(box(page)).toBeFocused()
  await expect(box(page)).toHaveValue('')
})

test('says when nothing matches', async ({ page }) => {
  await page.goto('/')
  await box(page).fill('zzqx')
  await expect(page.getByText('No matches for “zzqx”.')).toBeVisible()
})
