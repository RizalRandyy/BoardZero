import { expect, test, type Page } from '@playwright/test'

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
})
test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const current = (page: Page) => page.getByRole('region', { name: 'Current opening' })
const next = (page: Page) => page.getByRole('region', { name: 'Continuations' })
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })

test('finds an opening by name or code and walks through it', async ({ page }) => {
  await page.goto('/openings')
  await expect(current(page)).toContainText('Starting position')
  const search = page.getByLabel('Find an opening')
  await search.fill('zzz')
  await expect(page.getByRole('status')).toContainText('No opening matches')
  await search.fill('najdorf')
  await page.getByRole('region', { name: 'Search results' }).getByRole('button').first().click()
  await expect(current(page).getByRole('heading')).toHaveText('B90Sicilian Defense: Najdorf Variation')
  await expect(page.getByRole('group', { name: /^Chessboard/ })).toHaveAttribute('data-fen', /^rnbqkb1r\/1p2pppp\/p2p1n2\//)

  const first = next(page).getByRole('button').first()
  await first.click()
  await expect(current(page).getByLabel('Moves').getByRole('button')).toHaveCount(11)
  await page.keyboard.press('Home')
  await expect(current(page)).toContainText('Starting position')
  await expect(next(page).getByRole('button')).toHaveCount(20)
})

test('says when a line leaves the known openings', async ({ page }) => {
  await page.goto('/openings')
  await next(page).getByRole('button', { name: /^e4/ }).click()
  await expect(current(page).getByRole('heading')).toContainText('King’s Pawn Game'.replace('’', "'"))
  const board = (await page.getByTestId('board-surface').boundingBox())!
  const click = (file: number, rank: number) =>
    page.mouse.click(board.x + ((file + 0.5) * board.width) / 8, board.y + ((8 - rank + 0.5) * board.height) / 8)
  await click(7, 7)
  await click(7, 5)
  await expect(current(page).getByLabel('Moves')).toContainText('h5')
  await click(4, 1)
  await click(4, 2)
  await expect(current(page)).toContainText('leaves the named openings with 2. Ke2')
  await expect(next(page)).toContainText('No named opening continues from here')
})

test('is separate from the game in Analysis, but connects to it', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 *')
  await button(page, 'Import').click()
  await page.keyboard.press('End')
  const label = page.getByRole('link', { name: /Ruy Lopez/ })
  await expect(label).toBeVisible()

  await link(page, 'Opening Explorer').click()
  await expect(current(page)).toContainText('Starting position')
  await link(page, 'Analysis').click()
  await expect(moves(page).locator('[data-node]')).toHaveCount(6)

  await label.click()
  await expect(current(page)).toContainText('Ruy Lopez')
  await next(page).getByRole('button', { name: /^Ba4/ }).click()
  await button(page, 'Continue in Analysis').click()
  await expect(moves(page).locator('[data-node]')).toHaveCount(7)
  await button(page, 'Undo').click()
  await expect(moves(page).locator('[data-node]')).toHaveCount(6)
})

test('Analysis works when the openings can’t be loaded', async ({ page }) => {
  await page.route('**/assets/openings-*.js', (route) => route.abort())
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('1. e4 e5 *')
  await button(page, 'Import').click()
  await expect(moves(page).locator('[data-node]')).toHaveCount(2)
  await button(page, 'Save').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await expect(button(page, 'Saved')).toBeVisible()
})
