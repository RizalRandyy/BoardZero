import { expect, test, type Page } from '@playwright/test'

const PAGES = [
  ['/', 'Analysis'],
  ['/review', 'Game Review'],
  ['/analyses', 'My Analyses'],
  ['/openings', 'Opening Explorer'],
  ['/settings', 'Settings'],
] as const

const VIEWPORTS = [
  [1920, 1080],
  [1440, 900],
  [1366, 650],
  [1024, 768],
  [768, 1024],
  [820, 1180],
  [900, 600],
  [390, 844],
  [320, 640],
] as const

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
})
test.afterEach(() => expect(errors).toEqual([]))

const board = (page: Page) => page.getByTestId('board-surface')

test('navigates between all pages and supports the back button', async ({ page }) => {
  await page.goto('/')
  for (const [path, name] of PAGES.slice(1)) {
    await page.getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(path)
    await expect(page).toHaveTitle(`${name} · BoardZero`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await page.goBack()
  await expect(page).toHaveURL('/openings')
  await expect(page.getByRole('heading', { level: 1, name: 'Opening Explorer' })).toBeVisible()
})

test('opens deep links and reports unknown addresses', async ({ page }) => {
  await page.goto('/settings/')
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await page.goto('/nope')
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible()
})

test('settings apply immediately and survive a reload', async ({ page }) => {
  await page.goto('/settings')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await page.getByText('Light', { exact: true }).click()
  await page.getByText('Walnut', { exact: true }).click()
  await page.getByText('Compact', { exact: true }).click()
  await page.getByRole('switch', { name: 'Coordinates' }).click()
  await page.getByRole('switch', { name: 'Animations' }).click()
  await page.reload()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await expect(html).toHaveAttribute('data-board', 'walnut')
  await expect(html).toHaveAttribute('data-density', 'compact')
  await expect(html).toHaveAttribute('data-motion', 'off')
  await page.goto('/')
  await expect(board(page)).toHaveText('')
})

test('every board theme has its own colors', async ({ page }) => {
  await page.goto('/settings')
  const themes = page.getByRole('radiogroup', { name: 'Board theme' })
  await expect(themes.getByRole('radio')).toHaveCount(8)
  const seen = new Set<string>()
  for (const label of await themes.locator('label').all()) {
    await label.click()
    await expect(label.getByRole('radio')).toBeChecked()
    seen.add(await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement)
      return style.getPropertyValue('--board-light') + style.getPropertyValue('--board-dark')
    }))
  }
  expect(seen.size).toBe(8)
})

test('recovers from corrupted preferences', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('boardzero.preferences', '{broken'))
  await page.goto('/')
  await expect(board(page)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('works when browser storage is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      },
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Switch to light theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
})

test('flips the board', async ({ page }) => {
  await page.goto('/')
  await expect(board(page)).toHaveText('87654321abcdefgh')
  await page.getByRole('button', { name: 'Flip board' }).click()
  await expect(board(page)).toHaveText('12345678hgfedcba')
})

test('collapsing the analysis panel enlarges the board on tablets', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.goto('/')
  const before = (await board(page).boundingBox())!.width
  await page.getByRole('button', { name: 'Hide analysis panel' }).click()
  await expect(page.getByRole('complementary', { name: 'Analysis' })).toBeHidden()
  expect((await board(page).boundingBox())!.width).toBeGreaterThan(before + 100)
})

for (const [width, height] of VIEWPORTS) {
  test(`layout fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const [path] of PAGES) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeAttached()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0)
    }
    await page.goto('/')
    await page.evaluate(() => document.fonts.ready)
    const box = (await board(page).boundingBox())!
    expect(Math.abs(box.width - box.height)).toBeLessThan(1)
    expect(box.x + box.width).toBeLessThanOrEqual(width)
    const controls = (await page.getByRole('toolbar', { name: 'Board controls' }).boundingBox())!
    expect(controls.height, 'controls stay on one row').toBeLessThan(50)
    const gap = controls.y - (box.y + box.height)
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap, 'controls stay next to the board').toBeLessThan(60)
    if (width >= 768) {
      expect(controls.y + controls.height).toBeLessThanOrEqual(height)
    }
  })
}
