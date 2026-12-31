import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
})
test.afterEach(() => expect(errors).toEqual([]))

const PGN = '[White "Ann"]\n[Black "Ben"]\n[Result "1-0"]\n\n1. e4 e5 (1... c5 { sharp }) 2. Nf3 1-0\n\n[White "Carla"]\n[Black "Dan"]\n[Result "0-1"]\n\n1. d4 d5 0-1'
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })
const entries = (page: Page) => page.getByRole('list', { name: 'Saved analyses' }).getByRole('listitem')
const count = (page: Page) => page.getByTestId('saved-count')

async function importAll(page: Page) {
  await page.goto('/analyses')
  await button(page, 'Import games').click()
  await page.getByLabel('Paste one or more games').fill(PGN)
  await button(page, 'Import all').click()
  await button(page, 'Done').click()
  await expect(entries(page)).toHaveCount(2)
}

async function download(page: Page, name: string) {
  const waiting = page.waitForEvent('download')
  await button(page, name).first().click()
  const file = await waiting
  return { name: file.suggestedFilename(), text: await readFile(await file.path(), 'utf8') }
}

const choose = (page: Page, text: string, name = 'backup.json') =>
  page.getByLabel('Backup file').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })

test('moves everything to another browser through a backup', async ({ page, browser }) => {
  await importAll(page)
  await link(page, 'Settings').click()
  await page.getByRole('switch', { name: 'Coordinates' }).click()
  await expect(count(page)).toHaveText('2')
  await expect(page.getByText(/This site uses [\d.]+ [kMG]B/)).toBeVisible()
  const backup = await download(page, 'Download backup')
  expect(backup.name).toMatch(/^boardzero-backup-\d{4}-\d\d-\d\d\.json$/)

  const context = await browser.newContext()
  const other = await context.newPage()
  await other.goto('/settings')
  await expect(count(other)).toHaveText('0')
  await expect(button(other, 'Delete all')).toBeDisabled()
  await choose(other, backup.text)
  const dialog = other.getByRole('dialog')
  await expect(dialog).toContainText('It has 2 analyses')
  await dialog.getByRole('button', { name: 'Restore' }).click()
  await expect(dialog).toContainText('2 analyses added.')
  await button(other, 'Done').click()
  await expect(count(other)).toHaveText('2')
  await expect(other.getByRole('switch', { name: 'Coordinates' })).not.toBeChecked()

  await other.reload()
  await link(other, 'My Analyses').click()
  await entries(other).filter({ hasText: 'Ann' }).getByRole('button').first().click()
  await expect(moves(other)).toContainText('sharp')
  await context.close()
})

test('restoring keeps newer work and brings back what was deleted', async ({ page }) => {
  await importAll(page)
  await link(page, 'Settings').click()
  const { text } = await download(page, 'Download backup')

  await link(page, 'My Analyses').click()
  await button(page, 'Delete Carla – Dan').click()
  await button(page, 'Delete').click()
  await entries(page).getByRole('button').first().click()
  await moves(page).getByRole('button', { name: /^Nf3/ }).click()
  await button(page, 'Comment and rate').click()
  await page.getByLabel('Comment on Nf3').fill('newer')

  await link(page, 'Settings').click()
  await choose(page, text)
  await page.getByRole('dialog').getByRole('button', { name: 'Restore' }).click()
  await expect(page.getByRole('dialog')).toContainText('1 analysis added.')
  await expect(page.getByRole('dialog')).toContainText('1 analysis left unchanged')
  await button(page, 'Done').click()
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(2)
  await entries(page).filter({ hasText: 'Ann' }).getByRole('button').first().click()
  await expect(moves(page)).toContainText('newer')
})

test('refuses other files and leaves everything as it was', async ({ page }) => {
  await importAll(page)
  await link(page, 'Settings').click()
  await choose(page, PGN, 'games.pgn')
  await expect(page.getByRole('alert')).toContainText('not a complete BoardZero backup')
  await choose(page, '{"app":"BoardZero","format":99,"analyses":[]}')
  await expect(page.getByRole('alert')).toContainText('newer version')
  await choose(page, '{"app":"BoardZero","format":1,"analyses":[{"record":{"id":"x"}}]}')
  await expect(page.getByRole('dialog')).toContainText('One entry in the file is damaged')
  await button(page, 'Cancel').click()
  await expect(count(page)).toHaveText('2')
})

test('deletes everything only after a warning, and keeps the game on the board', async ({ page }) => {
  await importAll(page)
  await entries(page).filter({ hasText: 'Ann' }).getByRole('button').first().click()
  await expect(button(page, 'Saved')).toBeVisible()
  await link(page, 'Settings').click()
  await button(page, 'Delete all').click()
  const dialog = page.getByRole('dialog', { name: 'Delete all saved analyses?' })
  await expect(dialog).toContainText('2 analyses')
  await expect(dialog).toContainText('can’t be undone')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(count(page)).toHaveText('2')
  await button(page, 'Delete all').click()
  await dialog.getByRole('button', { name: 'Delete all' }).click()
  await expect(dialog).toBeHidden()
  await expect(count(page)).toHaveText('0')

  await link(page, 'Analysis').click()
  await expect(moves(page)).toContainText('sharp')
  await expect(button(page, 'Save')).toBeVisible()
  // Later changes must not bring the deleted entry back.
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+Shift+z')
  await page.reload()
  await link(page, 'My Analyses').click()
  await expect(page.getByText('Nothing saved yet.')).toBeVisible()
})

test('filters by result and remembers the list after opening a game', async ({ page }) => {
  await importAll(page)
  await page.getByLabel('Show').selectOption('Black won')
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page)).toContainText('Carla')
  await entries(page).getByRole('button').first().click()
  await expect(moves(page)).toContainText('d4')
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(1)
  await page.getByLabel('Show').selectOption('Draws')
  await button(page, 'Show everything').click()
  await expect(entries(page)).toHaveCount(2)
})

test('keeps the game of the tab through a reload', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('1. e4 e5 2. Nf3 Nc6 *')
  await button(page, 'Import').click()
  await moves(page).getByRole('button', { name: /^e5/ }).click()
  const board = page.getByRole('group', { name: /^Chessboard/ })
  const fen = await board.getAttribute('data-fen')
  await page.reload()
  await expect(moves(page)).toContainText('Nc6')
  await expect(board).toHaveAttribute('data-fen', fen!)
  await expect(button(page, 'Undo')).toBeDisabled()

  // Also from the explorer, which has its own board.
  await link(page, 'Opening Explorer').click()
  await page.reload()
  await link(page, 'Analysis').click()
  await expect(board).toHaveAttribute('data-fen', fen!)

  // A saved game stays tied to its entry, and later changes are saved to it.
  await button(page, 'Save').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await page.reload()
  await expect(button(page, 'Saved')).toBeVisible()
  await page.keyboard.press('End')
  await button(page, 'Comment and rate').click()
  await page.getByLabel('Comment on Nc6').fill('after reload')
  await page.reload()
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(1)
  await entries(page).getByRole('button').first().click()
  await expect(moves(page)).toContainText('after reload')

  await button(page, 'New analysis').click()
  await page.reload()
  await expect(moves(page)).not.toContainText('Nc6')
})

test('shows every piece set and uses the chosen one everywhere', async ({ page }) => {
  await page.goto('/settings')
  const sets = page.getByRole('radiogroup', { name: 'Piece set' })
  const samples = sets.locator('piece')
  await expect(samples).toHaveCount(10)
  for (const sample of await samples.all()) {
    const { width, height } = (await sample.boundingBox())!
    expect(width).toBeGreaterThan(30)
    expect(Math.abs(width - height)).toBeLessThan(1)
  }
  const picture = (piece: string) => page.locator(piece).first().evaluate((element) => getComputedStyle(element).backgroundImage)
  for (const [set, label] of [['merida', 'Merida'], ['celtic', 'Celtic'], ['spatial', 'Spatial'], ['rhosgfx', 'Terracotta']] as const) {
    await sets.getByText(label).click()
    await link(page, 'Analysis').click()
    for (const [color, letter] of [['white', 'w'], ['black', 'b']] as const) {
      for (const [name, piece] of [['pawn', 'P'], ['knight', 'N'], ['bishop', 'B'], ['rook', 'R'], ['queen', 'Q'], ['king', 'K']] as const) {
        expect(await picture(`cg-board piece.${name}.${color}`)).toContain(`/pieces/${set}/${letter}${piece}.svg`)
        const response = await page.request.get(`/pieces/${set}/${letter}${piece}.svg`)
        expect(response.headers()['content-type']).toContain('image/svg+xml')
      }
    }
    await link(page, 'Settings').click()
  }
  await page.reload()
  await expect(sets.getByRole('radio', { name: 'Terracotta' })).toBeChecked()
  await sets.getByText('Classic').click()
  await link(page, 'Analysis').click()
  expect(await picture('cg-board piece.king.white')).toContain('data:image/svg+xml')
})

test('makes a sound for each move forward, unless sounds are off', async ({ page }) => {
  await page.addInitScript(() => {
    const starts: string[] = []
    Object.assign(window, { starts })
    for (const type of [AudioBufferSourceNode, OscillatorNode]) {
      const { start } = type.prototype
      type.prototype.start = function (this: AudioScheduledSourceNode, ...args: [number?]) {
        starts.push(type.name)
        start.apply(this as never, args as never)
      }
    }
  })
  const heard = () => page.evaluate(() => (window as unknown as { starts: string[] }).starts.splice(0).length)
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('1. e4 d5 2. exd5 *')
  await button(page, 'Import').click()
  await page.keyboard.press('Home')
  await heard()
  await page.keyboard.press('ArrowRight')
  expect(await heard()).toBe(2)
  await page.keyboard.press('ArrowLeft')
  expect(await heard()).toBe(0)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await heard()
  await page.keyboard.press('ArrowRight')
  expect(await heard(), 'a capture knocks twice').toBe(4)
  await link(page, 'Settings').click()
  await page.getByRole('switch', { name: 'Move sounds' }).click()
  await link(page, 'Analysis').click()
  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  expect(await heard()).toBe(0)
})
