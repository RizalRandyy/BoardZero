import { expect, test, type Page } from '@playwright/test'
import { Chess } from 'chess.js'
import { SITE_URL } from './site.ts'

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
})
test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })
const current = (page: Page) => moves(page).locator('[data-node][aria-current]')
const board = (page: Page) => page.getByRole('group', { name: /^Chessboard/ })
const fen = (page: Page) => board(page).getAttribute('data-fen')
const graph = (page: Page) => page.getByRole('slider', { name: 'Evaluation by move' })
const move = (page: Page, san: string) => moves(page).locator('[data-node]').filter({ hasText: new RegExp(`^${san}`) }).first()

async function open(page: Page, pgn: string) {
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import').click()
}

async function exported(page: Page) {
  const download = page.waitForEvent('download')
  await button(page, 'Download PGN').click()
  const stream = await (await download).createReadStream()
  let text = ''
  for await (const chunk of stream) text += chunk
  return text.split('\n\n')[1]!.trim()
}

test.describe('variations', () => {
  test('promotes, returns to the main line and deletes', async ({ page }) => {
    await open(page, '1. e4 e5 (1... c5 2. Nf3 d6) 2. Nc3 *')
    await expect(button(page, 'Delete from this move')).toBeDisabled()
    await move(page, 'e5').click()
    await expect(button(page, 'Make main line')).toBeDisabled()

    await move(page, 'd6').click()
    await button(page, 'Return to main line').click()
    await expect(current(page)).toHaveText('e4')

    await move(page, 'd6').click()
    await button(page, 'Make main line').click()
    expect(await exported(page)).toBe('1. e4 c5 (1... e5 2. Nc3) 2. Nf3 d6 *')

    await move(page, 'e5').click()
    await button(page, 'Delete from this move').click()
    await expect(current(page)).toHaveText('e4')
    expect(await exported(page)).toBe('1. e4 c5 2. Nf3 d6 *')
    await button(page, 'Undo').click()
    expect(await exported(page)).toContain('(1... e5 2. Nc3)')
  })

  test('comments and rates moves, and exports both', async ({ page }) => {
    await open(page, '1. e4 e5 2. Nf3 *')
    await move(page, 'e5').click()
    await button(page, 'Comment and rate').click()
    await button(page, 'Dubious move').click()
    await page.getByLabel('Comment on e5').fill('Solid reply')
    // Typing must not trigger the board shortcuts.
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.type('f')
    await expect(current(page)).toHaveText('e5?!')
    await expect(moves(page)).toContainText('Solid replfy')
    await move(page, 'Nf3').click()
    await expect(page.getByLabel('Comment on Nf3')).toHaveValue('')
    expect(await exported(page)).toBe('1. e4 e5 $6 { Solid replfy } 2. Nf3 *')
    // A typed comment is one undo step.
    await button(page, 'Undo').click()
    expect(await exported(page)).toBe('1. e4 e5 $6 2. Nf3 *')
  })

  test('adds and leaves a preview on a portrait tablet', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('/')
    await button(page, 'Analyze position').click()
    await page.getByTestId('line-moves').first().getByRole('button').first().click()
    await expect(button(page, 'Add to game')).toBeInViewport({ ratio: 1 })
    await expect(button(page, 'Back to game')).toBeInViewport({ ratio: 1 })
    await button(page, 'Add to game').click()
    // The whole line is added; the board stays on the move that was shown.
    await expect(current(page)).toHaveText(/^\S/)
    await expect(button(page, 'Next move')).toBeEnabled()
  })
})

test.describe('with the engine', () => {
  test.use({
    storageState: {
      cookies: [],
      origins: [
        {
          origin: SITE_URL,
          localStorage: [{ name: 'boardzero.preferences', value: '{"state":{"engineDepth":12},"version":1}' }],
        },
      ],
    },
  })
  const GAME = '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 Qe6 *'
  const engine = (page: Page) => page.getByRole('region', { name: 'Engine', exact: true })
  const done = (page: Page) => expect(engine(page)).toContainText(/Depth \d+, done/, { timeout: 15_000 })
  const firstLine = (page: Page) => page.getByTestId('line-moves').first().getByRole('button')

  test('previews an engine line without changing the game, then adds it as a variation', async ({ page }) => {
    await open(page, '1. e4 e5 2. Nf3 *')
    await move(page, 'e4').click()
    await done(page)
    const start = await fen(page)
    await page.getByTestId('line-moves').nth(2).getByRole('button').nth(1).click()
    const preview = page.getByRole('region', { name: 'Line preview' })
    await expect(preview).toBeVisible()
    await expect(board(page)).toHaveAccessibleName(/previewing an engine line/)
    const second = await fen(page)
    expect(second).not.toBe(start)

    await page.keyboard.press('ArrowLeft')
    expect(await fen(page)).not.toBe(second)
    await button(page, 'First move').click()
    expect(await fen(page)).toBe(start)
    await expect(button(page, 'Previous move')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(preview).toBeHidden()
    expect(await fen(page)).toBe(start)
    await expect(moves(page).locator('[data-node]')).toHaveCount(3)

    // The third choice after 1. e4 may be e5 itself, so pick a line that is not.
    const index = await page.getByTestId('line-moves').evaluateAll((lines) => lines.findIndex((line) => !line.textContent!.startsWith('1... e5')))
    await page.getByTestId('line-moves').nth(index).getByRole('button').nth(1).click()
    const shown = await fen(page)
    await button(page, 'Add to game').click()
    await expect(preview).toBeHidden()
    expect(await fen(page)).toBe(shown)
    expect(await exported(page)).toMatch(/^1\. e4 e5 \(1\.\.\. (?!e5)/)
    await button(page, 'Undo').click()
    await expect(moves(page).locator('[data-node]')).toHaveCount(3)
  })

  test('keeps the evaluation of the game position during a preview', async ({ page }) => {
    await open(page, GAME)
    await page.keyboard.press('End')
    await done(page)
    const value = await page.getByTestId('evaluation').textContent()
    await firstLine(page).nth(3).click()
    await expect(page.locator('.cg-shapes line')).toHaveCount(0)
    await page.waitForTimeout(300)
    await expect(page.getByTestId('evaluation')).toHaveText(value!)
    await expect(engine(page)).toContainText('done')
  })

  test('fills the graph with real evaluations and follows clicks', async ({ page }) => {
    await open(page, GAME)
    // Nothing is drawn for positions that were never analyzed.
    await expect(button(page, 'Analyze 18 missing moves')).toBeVisible({ timeout: 10_000 })
    await expect(graph(page).locator('polyline[points*=" "]')).toHaveCount(0)
    await expect(page.getByTestId('graph-readout')).toContainText('Start')

    await button(page, 'Analyze 18 missing moves').click()
    await expect(page.getByRole('progressbar', { name: 'Analyzed positions' })).toBeVisible()
    // Moving around must not interrupt the analysis.
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('progressbar', { name: 'Analyzed positions' })).toBeHidden({ timeout: 18_000 })
    await expect(page.getByText(/missing move/)).toHaveCount(0)
    await expect(graph(page).locator('g[data-run="19"]')).toHaveCount(1)
    // 9... Qe6 loses the queen.
    await expect(graph(page).locator('[data-swing]').last()).toBeVisible()

    const box = (await graph(page).boundingBox())!
    await page.mouse.move(box.x + box.width - 2, box.y + 30)
    await expect(page.getByTestId('graph-readout')).toContainText('9... Qe6')
    await expect(page.getByTestId('graph-readout')).toContainText(/\+\d+\./)
    await page.mouse.click(box.x + box.width - 2, box.y + 30)
    await expect(current(page)).toHaveText(/^Qe6/)
    await page.mouse.move(box.x, box.y - 200)
    await page.keyboard.press('ArrowLeft')
    await expect(page.getByTestId('graph-readout')).toContainText('9. Bg5')
    await expect(graph(page)).toHaveAttribute('aria-valuetext', /^9\. Bg5, [+−]?\d/)
    // The same numbers are available as text next to the moves.
    await expect(move(page, 'Qe6')).toHaveText(/^Qe6\+\d+\.\d$/)
  })

  test('stops the game analysis on request and keeps what is done', async ({ page }) => {
    await open(page, GAME)
    await button(page, 'Analyze 18 missing moves').click({ timeout: 10_000 })
    const progress = page.getByRole('progressbar', { name: 'Analyzed positions' })
    await expect.poll(() => progress.getAttribute('value'), { timeout: 10_000 }).toMatch(/^[3-9]$/)
    await page.getByRole('region', { name: 'Evaluation graph' }).getByRole('button', { name: 'Stop' }).click()
    await expect(progress).toBeHidden()
    await expect(page.getByRole('button', { name: /Analyze \d+ missing moves/ })).toHaveText(/ (9|1[0-5]) /)
    await done(page)
  })

  test('draws checkmate from the rules', async ({ page }) => {
    await open(page, '1. f3 e5 2. g4 Qh4# 0-1')
    await page.keyboard.press('End')
    await expect(page.getByTestId('graph-readout')).toContainText('0-1')
  })
})

test('handles a game of 600 moves', async ({ page }) => {
  // Longer than any recorded tournament game. Quiet random moves, the same on every run.
  const chess = new Chess()
  let seed = 7
  for (let ply = 0; ply < 1200; ply++) {
    const options = chess.moves().filter((san) => !/[x#=]/.test(san))
    seed = (seed * 48_271) % 2_147_483_647
    chess.move(options[seed % options.length] ?? chess.moves()[0]!)
  }
  const last = chess.history().at(-1)!
  await open(page, chess.pgn())
  await expect(moves(page).locator('[data-node]')).toHaveCount(1200)

  await button(page, 'Last move').click()
  await expect(current(page)).toHaveText(new RegExp(`^${last.replace(/[+]/g, '\\+')}`))
  await expect(current(page)).toBeInViewport()
  expect((await fen(page))!.split(' ')[0]).toBe(chess.fen().split(' ')[0])

  const start = Date.now()
  for (let step = 0; step < 20; step++) await page.keyboard.press('ArrowLeft')
  for (let step = 0; step < 20; step++) chess.undo()
  await expect.poll(async () => (await fen(page))!.split(' ')[0]).toBe(chess.fen().split(' ')[0])
  expect(Date.now() - start, 'stepping back 20 moves').toBeLessThan(3_000)
})
