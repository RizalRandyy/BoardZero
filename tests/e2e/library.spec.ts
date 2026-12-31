import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test, type Page } from '@playwright/test'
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

const GAME = '[White "Ann"]\n[Black "Ben"]\n[Event "Club night"]\n\n1. e4 e5 (1... c5 { sharp }) 2. Nf3 Nc6 *'
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const moves = (page: Page) => page.getByRole('region', { name: 'Move list' })
const list = (page: Page) => page.getByRole('list', { name: 'Saved analyses' })
const entries = (page: Page) => list(page).getByRole('listitem')

async function open(page: Page, pgn: string) {
  await page.goto('/')
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import').click()
}

async function save(page: Page, name?: string) {
  await button(page, 'Save').click()
  const dialog = page.getByRole('dialog', { name: 'Save analysis' })
  if (name) await dialog.getByLabel('Name').fill(name)
  await dialog.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(button(page, 'Saved')).toBeVisible()
}

async function importAll(page: Page, pgn: string) {
  await page.goto('/analyses')
  await button(page, 'Import games').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import all').click()
}

test('saves a game, keeps later changes and reopens it after a reload', async ({ page }) => {
  await open(page, GAME)
  await save(page)
  // Changes after saving need no further action.
  await moves(page).getByRole('button', { name: /^Nc6/ }).click()
  await button(page, 'Comment and rate').click()
  await page.getByLabel('Comment on Nc6').fill('Main line')
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(1)
  await expect(entries(page)).toContainText('Ann – Ben')
  await expect(entries(page)).toContainText('C44')

  await page.reload()
  await entries(page).getByRole('button').first().click()
  await expect(page).toHaveURL('/')
  await expect(moves(page)).toContainText('Main line')
  await expect(moves(page)).toContainText('sharp')
  await expect(button(page, 'Saved')).toBeVisible()

  // Another game on the board is not the saved one; undo leads back to it.
  await button(page, 'New analysis').click()
  await expect(button(page, 'Save')).toBeVisible()
  await button(page, 'Undo').click()
  await expect(button(page, 'Saved')).toBeVisible()
})

test('keeps a review with the game', async ({ page }) => {
  await open(page, GAME)
  await save(page)
  await link(page, 'Game Review').click()
  await button(page, 'Review game').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 15_000 })
  const accuracy = await page.getByTestId('accuracy-white').textContent()
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(1)
  await page.reload()
  await entries(page).getByRole('button').first().click()
  await expect(page).toHaveURL('/')
  await link(page, 'Game Review').click()
  await expect(page.getByTestId('accuracy-white')).toHaveText(accuracy!)
  await expect(button(page, 'Review game')).toHaveCount(0)

  const download = page.waitForEvent('download')
  await button(page, 'Download reviewed PGN').click()
  const text = await readFile(await (await download).path(), 'utf8')
  expect(text).toContain('[%eval ')
  expect(text).toContain('[Annotator "BoardZero"]')
  expect(text).toContain('[ECO "C44"]')
})

test('stores the last changes when the page is closed right after them', async ({ page }) => {
  await open(page, '1. e4 e5 *')
  await save(page)
  await link(page, 'Game Review').click()
  await button(page, 'Review game').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible({ timeout: 15_000 })
  await link(page, 'Analysis').click()
  await moves(page).getByRole('button', { name: /^e5/ }).click()
  await button(page, 'Delete from this move').click()
  await page.reload()
  await link(page, 'My Analyses').click()
  await entries(page).getByRole('button').first().click()
  await expect(page).toHaveURL('/')
  await expect(moves(page).locator('[data-node]')).toHaveCount(1)
  await link(page, 'Game Review').click()
  await expect(page.getByTestId('accuracy-white')).toBeVisible()
})

test('edits game details and saves copies', async ({ page }) => {
  await page.goto('/')
  await save(page, 'My position')
  await button(page, 'Saved').click()
  const dialog = page.getByRole('dialog', { name: 'Saved analysis' })
  await expect(dialog.getByLabel('Name')).toHaveValue('My position')
  await dialog.getByText('Game details').click()
  await dialog.getByLabel('White', { exact: true }).fill('Carla')
  await dialog.getByLabel('Result').selectOption('1-0')
  await dialog.getByLabel('Name').fill('Renamed copy')
  await dialog.getByRole('button', { name: 'Save as a copy' }).click()
  await expect(dialog).toBeHidden()
  await link(page, 'My Analyses').click()
  await expect(entries(page)).toHaveCount(2)
  await expect(entries(page).filter({ hasText: 'Renamed copy' })).toContainText('Carla – ?, 1-0, Position')
})

test('files a game that ended in checkmate under its result', async ({ page }) => {
  await open(page, '1. f3 e5 2. g4 Qh4# *')
  await save(page, 'Quick mate')
  await button(page, 'Saved').click()
  const dialog = page.getByRole('dialog', { name: 'Saved analysis' })
  await dialog.getByText('Game details').click()
  await expect(dialog.getByLabel('Result')).toHaveValue('0-1')
  await dialog.getByRole('button', { name: 'Done' }).click()

  await link(page, 'My Analyses').click()
  await expect(entries(page)).toContainText('0-1')
  await page.getByLabel('Show', { exact: true }).selectOption('Black won')
  await expect(entries(page)).toHaveCount(1)
  await page.getByLabel('Show', { exact: true }).selectOption('Unfinished games')
  await expect(page.getByText('Nothing matches.')).toBeVisible()
})

test('searches, sorts, renames, exports and deletes', async ({ page }) => {
  const game = (white: string, text: string) => `[White "${white}"]\n[Black "Zoe"]\n\n${text} *\n\n`
  await importAll(page, game('Bob', '1. e4 c5') + game('Al', '1. d4 d5 2. c4') + game('Cy', '1. e4 Ke4'))
  const result = page.getByRole('dialog', { name: 'Import finished' })
  await expect(result).toContainText('2 games saved.')
  await expect(result).toContainText('Game 3: Can’t read this game: 1... Ke4 is not a legal move')
  await button(page, 'Done').click()

  const names = () => entries(page).locator('.font-semibold').allTextContents()
  await expect.poll(names).toEqual(['Bob – Zoe', 'Al – Zoe'])
  await page.getByLabel('Sort by').selectOption('name')
  await expect.poll(names).toEqual(['Al – Zoe', 'Bob – Zoe'])
  await page.getByLabel('Search saved analyses').fill('sicilian')
  await expect.poll(names).toEqual(['Bob – Zoe'])
  await page.getByLabel('Search saved analyses').fill('nothing here')
  await expect(page.getByText('Nothing matches.')).toBeVisible()
  await page.getByLabel('Search saved analyses').fill('')

  const download = page.waitForEvent('download')
  await button(page, 'Export all').click()
  const text = await readFile(await (await download).path(), 'utf8')
  expect(text.match(/\[White /g)).toHaveLength(2)

  await button(page, 'Rename Al – Zoe').click()
  await page.getByLabel('Name', { exact: true }).fill('Queen’s Gambit')
  await button(page, 'Rename').click()
  await button(page, 'Delete Bob – Zoe').click()
  await button(page, 'Keep').click()
  await expect(entries(page)).toHaveCount(2)
  await button(page, 'Delete Bob – Zoe').click()
  await button(page, 'Delete').click()
  await expect.poll(names).toEqual(['Queen’s Gambit'])
  await page.reload()
  await expect.poll(names).toEqual(['Queen’s Gambit'])
})

test('keeps tabs in step, and never brings back a deleted entry', async ({ page, context }) => {
  await open(page, GAME)
  await save(page)
  const other = await context.newPage()
  await other.goto('/analyses')
  await expect(entries(other)).toHaveCount(1)
  await button(other, 'Delete Ann – Ben').click()
  await button(other, 'Delete').click()
  await expect(other.getByText('Nothing saved yet')).toBeVisible()
  await moves(page).getByRole('button', { name: /^Nc6/ }).click()
  await button(page, 'Delete from this move').click()
  await expect(button(page, 'Save')).toBeVisible()
  await other.reload()
  await expect(other.getByText('Nothing saved yet')).toBeVisible()
})

test('lists damaged entries without hiding the others', async ({ page }) => {
  await open(page, GAME)
  await save(page)
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('boardzero')
        request.onsuccess = () => {
          const transaction = request.result.transaction('analyses', 'readwrite')
          transaction.objectStore('analyses').put({ id: 'broken' })
          transaction.objectStore('analyses').put({ id: 'unreadable', name: 'Unreadable', pgn: '1. e4 Ke4 *' })
          transaction.oncomplete = () => {
            request.result.close()
            resolve()
          }
          transaction.onerror = () => reject(transaction.error)
        }
      }),
  )
  await page.goto('/analyses')
  await expect(entries(page)).toHaveCount(2)
  await entries(page).filter({ hasText: 'Unreadable' }).getByRole('button').first().click()
  await expect(page.getByRole('alert')).toContainText('“Unreadable” could not be opened')
  await expect(page).toHaveURL('/analyses')
  const damaged = page.getByRole('region', { name: 'Damaged entries' })
  await damaged.getByRole('button', { name: 'Delete' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(damaged).toBeHidden()
})

test('explains when the browser blocks storage', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('Blocked', 'SecurityError')
    }
  })
  await page.goto('/analyses')
  await expect(page.getByRole('alert')).toContainText('storage can’t be used')
  await page.goto('/')
  await button(page, 'Save').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('storage can’t be used')
})

test('takes a dropped file', async ({ page }) => {
  await page.goto('/analyses')
  await button(page, 'Import games').click()
  const files = await page.evaluateHandle((pgn) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([pgn], 'club.pgn'))
    return transfer
  }, GAME)
  await page.getByTestId('pgn-source').dispatchEvent('drop', { dataTransfer: files })
  await expect(page.getByRole('dialog', { name: 'Import finished' })).toContainText('1 game saved.')
})

test('imports a large file while the page stays responsive', async ({ page }) => {
  test.setTimeout(60_000)
  const game = '[White "W"]\n[Black "B"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 1/2-1/2\n\n'
  await page.goto('/analyses')
  await page.evaluate(() => {
    const state = { last: performance.now(), longest: 0 }
    Object.assign(window, { state })
    const tick = () => {
      state.longest = Math.max(state.longest, performance.now() - state.last)
      state.last = performance.now()
      setTimeout(tick, 10)
    }
    tick()
  })
  await button(page, 'Import games').click()
  const files = await page.evaluateHandle((pgn) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([pgn.repeat(1500)], 'large.pgn'))
    return transfer
  }, game)
  await page.getByTestId('pgn-source').dispatchEvent('drop', { dataTransfer: files })
  await expect(page.getByRole('dialog', { name: 'Import finished' })).toContainText('1,500 games saved.', { timeout: 50_000 })
  expect(await page.evaluate(() => (window as unknown as { state: { longest: number } }).state.longest)).toBeLessThan(500)
  await button(page, 'Done').click()
  await expect(entries(page)).toHaveCount(50)
  await button(page, 'Show more').click()
  await expect(entries(page)).toHaveCount(100)
})

test('survives closing the browser', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'boardzero-'))
  try {
    const start = () => chromium.launchPersistentContext(folder, { channel: 'chrome', baseURL: SITE_URL })
    const first = await start()
    const page = first.pages()[0]!
    await open(page, GAME)
    await save(page, 'Before the restart')
    await first.close()
    const second = await start()
    const again = second.pages()[0]!
    await again.goto('/analyses')
    await expect(entries(again)).toContainText('Before the restart')
    await second.close()
  } finally {
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
})

for (const [width, height] of [[1280, 720], [768, 1024], [390, 844], [320, 640]] as const) {
  test(`saved analyses fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await importAll(page, `[White "${'Verylongname'.repeat(5)}"]\n[Black "${'Another long name '.repeat(5)}"]\n[Event "Open"]\n\n1. e4 c5 2. Nf3 d6 3. d4 *`)
    await button(page, 'Done').click()
    await expect(entries(page)).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    const box = (await entries(page).boundingBox())!
    const last = (await button(page, /^Delete Very/).boundingBox())!
    expect(last.x + last.width).toBeLessThanOrEqual(box.x + box.width)
  })
}
