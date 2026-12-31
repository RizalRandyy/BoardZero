import { expect, test, type Page } from '@playwright/test'
import { SITE_URL } from './site.ts'

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
})
test.afterEach(() => expect(errors).toEqual([]))

test.use({
  storageState: {
    cookies: [],
    origins: [
      {
        origin: SITE_URL,
        localStorage: [{ name: 'boardzero.preferences', value: '{"state":{"engineAuto":false,"reviewSpeed":"fast"},"version":1}' }],
      },
    ],
  },
})

const GAME = '[White "Ann"]\n[Black "Ben"]\n\n1. e4 e5 2. Nf3 Nc6 (2... d6) 3. Bc4 Nf6 4. d3 Nxe4 5. dxe4 Qe7 *'

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const panel = (page: Page) => page.getByRole('complementary', { name: 'Game review' })
const explanation = (page: Page) => page.getByRole('region', { name: 'Move explanation' })
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })
const progress = (page: Page) => page.getByRole('progressbar', { name: 'Reviewed positions' })
const fen = (page: Page) => page.getByRole('group', { name: /^Chessboard/ }).getAttribute('data-fen')

async function open(page: Page, pgn: string) {
  await page.goto('/review')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import').click()
}

async function review(page: Page, pgn: string) {
  await open(page, pgn)
  await button(page, 'Review game').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 18_000 })
}

test('asks for a game first and shows no numbers before a review', async ({ page }) => {
  await page.goto('/review')
  await expect(panel(page)).toContainText('Import a game, or play the moves on the board')
  await expect(button(page, 'Review game')).toHaveCount(0)
  await open(page, GAME)
  await expect(button(page, 'Review game')).toBeVisible()
  await expect(page.getByTestId('accuracy-white')).toHaveCount(0)
  await expect(page.locator('[data-category]')).toHaveCount(0)
})

test('reviews a game, explains the blunder and shows the better move', async ({ page }) => {
  await review(page, GAME)
  await expect(panel(page)).toContainText('Ann')
  const accuracy = async (side: string) => Number.parseInt((await page.getByTestId(`accuracy-${side}`).textContent())!)
  expect(await accuracy('white')).toBeGreaterThan(await accuracy('black'))

  // Every move of the main line has exactly one category.
  const cells = await page.locator('[data-row] td').allTextContents()
  expect(cells.reduce((sum, cell) => sum + Number(cell), 0)).toBe(10)

  await page.getByRole('region', { name: 'Key moments' }).getByRole('button', { name: /4\.\.\. Nxe4/ }).click()
  await expect(explanation(page)).toContainText('Nxe4 is a blunder')
  await expect(explanation(page).getByLabel('Evaluation', { exact: true })).toHaveText(/^Before[+−]\d\.\d\dAfter\+\d+\.\d\dBlack loses\d\d%$/)
  await expect(explanation(page)).toContainText('It allows dxe4, which wins the knight on e4.')
  await expect(page.getByTestId('move-mark').locator('[data-category="blunder"]')).toBeVisible()
  await expect(moves(page).locator('[aria-current]')).toContainText('Blunder Nxe4')

  // The better line starts one move earlier; ending it returns to the blunder.
  const played = await fen(page)
  const better = explanation(page).getByRole('listitem', { name: 'Better' })
  await better.getByRole('button').first().click()
  const alternative = await fen(page)
  expect(alternative).not.toBe(played)
  await expect(explanation(page)).toContainText('Nxe4 is a blunder')
  await expect(page.getByTestId('move-mark')).toHaveCount(0)
  await explanation(page).getByRole('listitem', { name: 'Then' }).getByRole('button').first().click()
  await expect(page.getByRole('region', { name: 'Line preview' })).toBeVisible()
  await better.getByRole('button').first().click()
  expect(await fen(page)).toBe(alternative)
  await page.keyboard.press('Escape')
  expect(await fen(page)).toBe(played)

  await better.getByRole('button').first().click()
  await button(page, 'Add to game').click()
  expect(await fen(page)).toBe(alternative)
  await expect(explanation(page)).toContainText('This move is a variation')
  await page.getByText('Summary', { exact: true }).click()
  await expect(page.getByTestId('accuracy-black')).toBeVisible()
})

test('jumps to moves from the counts and the graph', async ({ page }) => {
  await review(page, GAME)
  await button(page, /^Black, Blunder: \d+$/).click()
  await expect(explanation(page)).toContainText('is a blunder')
  await page.getByText('Summary', { exact: true }).click()
  await button(page, 'How it works').click()
  const dialog = page.getByRole('dialog', { name: 'How reviews work' })
  await expect(dialog).toContainText('BoardZero’s own estimate')
  await expect(dialog.locator('[data-category]')).toHaveCount(11)
  await page.keyboard.press('Escape')
  const graph = page.getByRole('slider', { name: 'Evaluation by move' })
  const box = (await graph.boundingBox())!
  await graph.click({ position: { x: box.width - 1, y: 20 } })
  await expect(graph).toHaveAttribute('aria-valuenow', '10')
  await expect(page.getByTestId('move-mark')).toBeVisible()
})

test('marks book moves and steps through the key moments', async ({ page }) => {
  await review(page, GAME)
  // The Two Knights Defense lasts until 4. d3; after that the players are on their own.
  await expect(page.locator('[data-row="book"] td')).toHaveText(['4', '3'])
  await page.getByText('Moves', { exact: true }).click()
  await button(page, 'Next key moment').click()
  await expect(explanation(page)).toContainText('Nxe4 is a blunder')
  await button(page, 'First move').click()
  await expect(button(page, 'Previous key moment')).toBeDisabled()
  await button(page, 'Next move').click()
  await expect(explanation(page)).toContainText('e4 is a book move')
  await expect(explanation(page).getByLabel('Evaluation', { exact: true })).toContainText('White loses')
  await button(page, 'Last move').click()
  await expect(button(page, 'Next key moment')).toBeDisabled()
  await button(page, 'Previous key moment').click()
  await expect(explanation(page)).toContainText(/is a (blunder|great move)/)
})

test('can be stopped and continued, and reviews only what is new', async ({ page }) => {
  await open(page, GAME)
  await button(page, 'Review game').click()
  await expect.poll(async () => Number(await progress(page).getAttribute('value')), { timeout: 10_000 }).toBeGreaterThan(2)
  await button(page, 'Stop').click()
  await button(page, 'Continue review').click()
  expect(Number(await progress(page).getAttribute('max'))).toBeLessThan(10)
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 15_000 })

  // A move added to the end of the game needs one more position.
  await page.keyboard.press('End')
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
  const board = (await page.getByTestId('board-surface').boundingBox())!
  const click = (file: number, rank: number) =>
    page.mouse.click(board.x + ((file + 0.5) * board.width) / 8, board.y + ((8 - rank + 0.5) * board.height) / 8)
  await click(1, 1)
  await click(2, 3)
  await expect(button(page, 'Continue review')).toBeVisible()
  await expect(page.getByTestId('accuracy-white')).toHaveCount(0)
  await button(page, 'Continue review').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 10_000 })
})

test('ends the review when another game is opened', async ({ page }) => {
  await open(page, GAME)
  await button(page, 'Review game').click()
  await expect(progress(page)).toBeVisible()
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('1. d4 d5 *')
  await button(page, 'Import').click()
  await expect(progress(page)).toBeHidden()
  await expect(button(page, 'Review game')).toBeVisible()
})

test('handles a game that ends in checkmate, and a custom start', async ({ page }) => {
  await review(page, '1. f3 e5 2. g4 Qh4# 0-1')
  await page.keyboard.press('End')
  await page.getByText('Moves', { exact: true }).click()
  await expect(explanation(page)).toContainText('Qh4# is the best move')
  await expect(explanation(page)).toContainText('Checkmate')
  await review(page, '[SetUp "1"]\n[FEN "4k3/8/8/8/8/8/4P3/4K3 b - - 0 40"]\n\n40... Kd7 41. e4 *')
  await expect(panel(page).getByRole('table')).toBeVisible()
})

test('reports a missing engine and recovers', async ({ page }) => {
  await page.route('**/*.wasm', (route) => route.abort())
  await open(page, '1. e4 e5 *')
  await button(page, 'Review game').click()
  await expect(panel(page).getByRole('alert')).toContainText('Stockfish isn’t running')
  await page.unroute('**/*.wasm')
  await button(page, 'Review game').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 15_000 })
})

for (const [width, height] of [[1280, 720], [768, 1024], [900, 600], [390, 844], [320, 640]] as const) {
  test(`a finished review fits ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await review(page, '1. e4 e5 2. Nf3 f6 3. Nxe5 fxe5 *')
    for (const view of ['Summary', 'Moves']) {
      await page.getByText(view, { exact: true }).click()
      const wide = await panel(page).evaluate((element) =>
        [element, ...element.querySelectorAll('div, section')]
          .filter((part) => part.scrollWidth > part.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(part).overflowX))
          .map((part) => part.className),
      )
      expect(wide).toEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }
  })
}
