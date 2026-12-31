import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

let errors: string[]
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto('/')
  // Keys pressed before React mounts would be lost.
  await expect(board(page)).toBeVisible()
})
test.afterEach(() => expect(errors).toEqual([]))

const board = (page: Page) => page.getByRole('group', { name: /^Chessboard/ })
const fen = (page: Page) => board(page).getAttribute('data-fen')
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function point(page: Page, square: string, flipped = false) {
  const box = (await board(page).boundingBox())!
  let file = square.charCodeAt(0) - 97
  let rank = Number(square[1]) - 1
  if (flipped) [file, rank] = [7 - file, 7 - rank]
  return { x: box.x + ((file + 0.5) * box.width) / 8, y: box.y + ((7 - rank + 0.5) * box.height) / 8 }
}

async function clickMove(page: Page, from: string, to: string, flipped = false) {
  for (const square of [from, to]) {
    const { x, y } = await point(page, square, flipped)
    await page.mouse.click(x, y)
  }
}

async function dragMove(page: Page, from: string, to: string) {
  const start = await point(page, from)
  const end = await point(page, to)
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 6 })
  await page.mouse.up()
}

async function loadFen(page: Page, value: string) {
  await button(page, 'Load FEN').click()
  await page.getByLabel('Position in FEN notation').fill(value)
  await button(page, 'Load position').click()
}

async function importPgn(page: Page, pgn: string) {
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import').click()
}

test('plays legal moves by click and by drag, and refuses illegal ones', async ({ page }) => {
  await clickMove(page, 'e2', 'e4')
  await expect(moves(page)).toContainText('e4')
  await dragMove(page, 'e7', 'e5')
  await expect(moves(page)).toContainText('e5')
  const before = await fen(page)
  await clickMove(page, 'g1', 'g4')
  await dragMove(page, 'f1', 'f5')
  await dragMove(page, 'd7', 'd5')
  expect(await fen(page)).toBe(before)
  await expect(moves(page).getByRole('button')).toHaveCount(2)
  await expect(page.getByRole('status')).toHaveText('White to move')
})

test('marks legal destinations and the last move, unless turned off', async ({ page }) => {
  const { x, y } = await point(page, 'g1')
  await page.mouse.click(x, y)
  await expect(page.locator('square.selected')).toHaveCount(1)
  await expect(page.locator('square.move-dest')).toHaveCount(2)
  const target = await point(page, 'f3')
  await page.mouse.click(target.x, target.y)
  await expect(page.locator('square.last-move')).toHaveCount(2)

  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await page.getByRole('switch', { name: 'Legal moves' }).click()
  await page.getByRole('switch', { name: 'Last move' }).click()
  await page.getByRole('link', { name: 'Analysis', exact: true }).click()
  await expect(moves(page)).toContainText('Nf3')
  await expect(page.locator('square.last-move')).toHaveCount(0)
  const pawn = await point(page, 'e7')
  await page.mouse.click(pawn.x, pawn.y)
  await expect(page.locator('square.selected')).toHaveCount(1)
  await expect(page.locator('square.move-dest')).toHaveCount(0)
})

test('castles and moves the rook too', async ({ page }) => {
  await loadFen(page, 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  await clickMove(page, 'e1', 'g1')
  await expect(moves(page)).toContainText('O-O')
  expect(await fen(page)).toBe('r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1')
  await expect(page.locator('cg-board piece')).toHaveCount(6)
  await dragMove(page, 'e8', 'c8')
  await expect(moves(page)).toContainText('O-O-O')
})

test('captures en passant and removes the pawn', async ({ page }) => {
  await loadFen(page, '4k3/3p4/8/4P3/8/8/8/4K3 b - - 0 1')
  await clickMove(page, 'd7', 'd5')
  await expect(moves(page)).toContainText('d5')
  await clickMove(page, 'e5', 'd6')
  await expect(moves(page)).toContainText('exd6')
  await expect(page.locator('cg-board piece:not(.fading)')).toHaveCount(3)
})

test('asks for the promotion piece and can cancel', async ({ page }) => {
  const start = '8/P6k/8/8/8/8/8/K7 w - - 0 1'
  await loadFen(page, start)
  await clickMove(page, 'a7', 'a8')
  const picker = page.getByRole('dialog', { name: 'Choose a promotion piece' })
  await expect(picker.getByRole('button', { name: 'Promote to queen' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  expect(await fen(page)).toBe(start)
  await clickMove(page, 'a7', 'a8')
  await picker.getByRole('button', { name: 'Promote to knight' }).click()
  await expect(moves(page)).toContainText('a8=N')
  await expect(page.locator('cg-board piece.knight.white')).toHaveCount(1)
})

test('shows check and checkmate', async ({ page }) => {
  await importPgn(page, '1. f3 e5 2. g4 Qh4#')
  await page.keyboard.press('End')
  await expect(page.getByRole('status')).toHaveText('Checkmate, Black wins')
  await expect(page.locator('square.check')).toHaveCount(1)
  await expect(page.locator('square.checkmate')).toHaveCount(1)
  await expect(page.getByTestId('mated-king')).toHaveAttribute('data-square', 'e1')
  await expect(page.getByTestId('winning-king')).toHaveAttribute('data-square', 'e8')

  // The marks follow the board when it flips.
  await page.keyboard.press('f')
  const mated = (await page.getByTestId('mated-king').boundingBox())!
  const square = await point(page, 'e1', true)
  expect(Math.abs(mated.x - square.x)).toBeLessThan(40)
  expect(Math.abs(mated.y - square.y)).toBeLessThan(40)
  await page.keyboard.press('f')

  const king = await point(page, 'e1')
  await page.mouse.click(king.x, king.y)
  await expect(page.locator('square.move-dest')).toHaveCount(0)
})

test('clears the checkmate marks when stepping back, and never shows them for stalemate', async ({ page }) => {
  await importPgn(page, '1. f3 e5 2. g4 Qh4#')
  await page.keyboard.press('End')
  await expect(page.getByTestId('mated-king')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByTestId('mated-king')).toHaveCount(0)
  // Chessground keeps unused squares in the page, hidden, to reuse them.
  await expect(page.locator('square.checkmate')).toBeHidden()
  await loadFen(page, '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
  await expect(page.getByRole('status')).toHaveText('Draw by stalemate')
  await expect(page.getByTestId('mated-king')).toHaveCount(0)
})

test('plays correctly on a flipped board', async ({ page }) => {
  await page.keyboard.press('f')
  await clickMove(page, 'e2', 'e4', true)
  await expect(moves(page)).toContainText('e4')
})

test('navigates with buttons, keyboard and the move list', async ({ page }) => {
  await importPgn(page, '1. e4 e5 2. Nf3 Nc6 *')
  const current = page.locator('[data-node][aria-current]')
  await expect(current).toHaveCount(0)
  await button(page, 'Next move').click()
  await expect(current).toHaveText('e4')
  await page.keyboard.press('ArrowRight')
  await expect(current).toHaveText('e5')
  await button(page, 'Last move').click()
  await expect(current).toHaveText('Nc6')
  await expect(button(page, 'Next move')).toBeDisabled()
  await page.keyboard.press('ArrowLeft')
  await expect(current).toHaveText('Nf3')
  await button(page, 'First move').click()
  await expect(current).toHaveCount(0)
  await button(page, 'e5').click()
  expect(await fen(page)).toContain('4p3/4P3')
})

test('plays through the moves and stops at the end', async ({ page }) => {
  await importPgn(page, '1. e4 e5 *')
  await button(page, 'Play through moves').click()
  await expect(button(page, 'Pause')).toBeVisible()
  await expect(page.locator('[data-node][aria-current]')).toHaveText('e5', { timeout: 4000 })
  await expect(button(page, 'Play through moves')).toBeDisabled()
})

test('keeps the original line when a different move is played', async ({ page }) => {
  await importPgn(page, '1. e4 e5 2. Nf3 *')
  await button(page, 'e4').click()
  await clickMove(page, 'c7', 'c5')
  await expect(moves(page).getByRole('button')).toHaveText(['e4', 'e5', 'c5', 'Nf3'])
  await button(page, 'Undo').click()
  await expect(moves(page).getByRole('button')).toHaveText(['e4', 'e5', 'Nf3'])
  await page.keyboard.press('Control+Shift+Z')
  await expect(moves(page).getByRole('button')).toHaveCount(4)
})

test('undo restores a game after reset or new analysis', async ({ page }) => {
  await clickMove(page, 'd2', 'd4')
  await button(page, 'Reset position').click()
  await expect(moves(page)).toContainText('No moves yet')
  await button(page, 'New analysis').click()
  await page.keyboard.press('Control+Z')
  await page.keyboard.press('Control+Z')
  await expect(moves(page)).toContainText('d4')
})

test('explains FEN errors and keeps the dialog open', async ({ page }) => {
  await loadFen(page, '4k3/8/8/8/8/8/8/4R1K1 w - - 0 1')
  await expect(page.getByRole('alert')).toHaveText('Black is in check, but it is White’s turn.')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await fen(page)).toContain('rnbqkbnr/pppppppp')
})

test('copies and pastes FEN through the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await clickMove(page, 'e2', 'e4')
  await button(page, 'Copy FEN').click()
  await expect(button(page, 'Copied')).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toBe(await fen(page))
  await button(page, 'New analysis').click()
  await button(page, 'Load FEN').click()
  await button(page, 'Paste').click()
  await button(page, 'Load position').click()
  expect(await fen(page)).toBe(copied)
})

test('opens a PGN file with several games and exports the chosen one', async ({ page }) => {
  const file = `[Event "Club"]\n[White "Ada"]\n[Black "Bo"]\n[Result "1-0"]\n\n1. e4 {Good} e5 (1... c5 2. Nf3) 2. Nf3 1-0\n
[Event "Cup"]\n[White "Cy"]\n[Black "Di"]\n[Result "*"]\n\n1. d4 d5 *\n`
  await button(page, 'Import PGN').click()
  await page.getByLabel('PGN file').setInputFiles({ name: 'games.pgn', mimeType: 'text/plain', buffer: Buffer.from(file) })
  await page.getByLabel('Search 2 games').fill('ada')
  await page.getByRole('button', { name: /Ada – Bo/ }).click()
  await expect(page.getByText('Ada – Bo')).toBeVisible()
  await expect(moves(page)).toContainText('Good')

  const download = page.waitForEvent('download')
  await button(page, 'Download PGN').click()
  const saved = await download
  expect(saved.suggestedFilename()).toBe('Ada vs Bo.pgn')
  const text = await readFile(await saved.path(), 'utf8')
  expect(text).toContain('[Event "Club"]')
  expect(text).toContain('1. e4 { Good } 1... e5 (1... c5 2. Nf3) 2. Nf3 1-0')
})

test('explains PGN errors and reports parts left out', async ({ page }) => {
  await importPgn(page, '1. e4 e5 2. Ke4')
  await expect(page.getByRole('alert')).toContainText('2. Ke4 is not a legal move')
  await page.getByLabel('Paste one or more games').fill('1. e4 (1. Qh5) e5 *')
  await button(page, 'Import').click()
  await expect(page.getByText('Game imported, with parts left out')).toBeVisible()
  await expect(moves(page).getByRole('button')).toHaveText(['e4', 'e5'])
})

test('opens a file with 20,000 games without freezing', async ({ page }) => {
  const game = `[Event "Big"]\n[White "A"]\n[Black "B"]\n[Result "*"]\n\n${'1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 '.repeat(3)}*\n\n`
  await button(page, 'Import PGN').click()
  // Count only what happens after the app receives the file: Playwright builds the
  // file inside the page first, which is itself a long task.
  await page.evaluate(() => {
    const state = window as unknown as { longest: number }
    let received = Infinity
    state.longest = 0
    document.addEventListener('change', () => (received = performance.now()), { capture: true, once: true })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.startTime >= received) state.longest = Math.max(state.longest, entry.duration)
      }
    }).observe({ type: 'longtask' })
  })
  await page.getByLabel('PGN file').setInputFiles({ name: 'big.pgn', mimeType: 'text/plain', buffer: Buffer.from(game.repeat(19_999) + game.replace('"Big"', '"Last"').replace('"A"', '"Zed"')) })
  await expect(page.getByLabel('Search 20,000 games')).toBeVisible()
  await page.getByLabel('Search 20,000 games').fill('Last')
  await expect(page.getByRole('button', { name: /Zed – B/ })).toBeVisible()
  const longest = await page.evaluate(() => (window as unknown as { longest: number }).longest)
  expect(longest).toBeLessThan(400)
})

test('works by touch on a phone', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  const page = await context.newPage()
  await page.goto('/')
  for (const square of ['e2', 'e4']) {
    const { x, y } = await point(page, square)
    await page.touchscreen.tap(x, y)
  }
  await expect(moves(page)).toContainText('e4')
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await context.close()
})
