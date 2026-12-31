import { expect, test, type Page } from '@playwright/test'

// These run the real Stockfish build. No evaluation here is mocked.
test.use({ storageState: { cookies: [], origins: [] } })

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const engine = (page: Page) => page.getByRole('region', { name: 'Engine', exact: true })
const evaluation = (page: Page) => page.getByTestId('evaluation')
const lines = (page: Page) => page.getByRole('list', { name: 'Engine lines' }).getByRole('listitem')
const bar = (page: Page) => page.locator('[data-white-share]')
const done = (page: Page) => expect(engine(page)).toContainText(/Depth \d+, done/, { timeout: 15_000 })

async function start(page: Page, preferences: Record<string, unknown> = {}) {
  await page.addInitScript((state) => {
    if (!localStorage.getItem('boardzero.preferences')) {
      localStorage.setItem('boardzero.preferences', JSON.stringify({ state, version: 1 }))
    }
  }, { engineDepth: 12, ...preferences })
  await page.goto('/')
}

async function loadFen(page: Page, fen: string) {
  await button(page, 'Load FEN').click()
  await page.getByLabel('Position in FEN notation').fill(fen)
  await button(page, 'Load position').click()
}

async function importPgn(page: Page, pgn: string) {
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(pgn)
  await button(page, 'Import').click()
}

test('evaluates the starting position with three lines', async ({ page }) => {
  await start(page)
  await done(page)
  await expect(lines(page)).toHaveCount(3)
  const value = Number((await evaluation(page).textContent())!.replace('−', '-'))
  expect(value).toBeGreaterThan(0)
  expect(value).toBeLessThan(1)
  await expect(page.getByTestId('best-move')).toHaveText(/^(e4|d4|Nf3|c4)$/)
  await expect(page.locator('.cg-shapes line')).toHaveCount(1)
  await expect(lines(page).first()).toContainText('1. ')
})

for (const [name, fen, score, best, share] of [
  ['White mates, White to move', '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'M1', 'Ra8#', '1.000'],
  ['White mates, Black to move', '7k/8/5KR1/8/8/8/8/8 b - - 0 1', 'M1', 'Kh7', '1.000'],
  ['Black mates, Black to move', 'r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 1', '−M1', 'Ra1#', '0.000'],
] as const) {
  test(`keeps White's point of view: ${name}`, async ({ page }) => {
    await start(page)
    await loadFen(page, fen)
    await done(page)
    await expect(page.getByTestId('best-move')).toHaveText(best)
    if (name.startsWith('White mates, Black')) await expect(evaluation(page)).toHaveText(/^M\d+$/)
    else await expect(evaluation(page)).toHaveText(score)
    await expect(bar(page)).toHaveAttribute('data-white-share', share)
  })
}

test('scores material with the right sign for both sides to move', async ({ page }) => {
  await start(page)
  for (const turn of ['w', 'b']) {
    // White is a queen up.
    await loadFen(page, `rnb1kbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR ${turn} KQkq - 0 1`)
    await done(page)
    await expect(evaluation(page)).toHaveText(/^\+([3-9]|\d\d)\./)
    expect(Number(await bar(page).getAttribute('data-white-share'))).toBeGreaterThan(0.75)
  }
  await page.keyboard.press('f')
  expect(Number(await bar(page).getAttribute('data-white-share'))).toBeGreaterThan(0.75)
})

test('never shows results of another position while moving quickly', async ({ page }) => {
  await start(page, { engineLimit: 'infinite' })
  await importPgn(page, '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 *')
  // Watch every DOM update: the first engine move must always fit the position on the board.
  await page.evaluate(() => {
    const state = window as unknown as { mismatches: string[]; seen: number }
    state.mismatches = []
    state.seen = 0
    new MutationObserver(() => {
      const fen = document.querySelector('[data-fen]')!.getAttribute('data-fen')!.split(' ')
      const line = document.querySelector('[data-testid="line-moves"]')?.textContent
      if (!line) return
      state.seen++
      const expected = `${fen[5]}${fen[1] === 'w' ? '. ' : '... '}`
      if (!line.startsWith(expected)) state.mismatches.push(`${fen.join(' ')} -> ${line}`)
    }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true })
  })
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 17; i++) {
      await page.keyboard.press('ArrowRight')
      await page.waitForTimeout(i % 4 === 0 ? 160 : 15)
    }
    await page.keyboard.press('Home')
  }
  await expect(lines(page).first()).toContainText('1. ')
  const { mismatches, seen } = await page.evaluate(() => {
    const state = window as unknown as { mismatches: string[]; seen: number }
    return { mismatches: state.mismatches, seen: state.seen }
  })
  expect(mismatches).toEqual([])
  expect(seen).toBeGreaterThan(5)
  expect(page.workers()).toHaveLength(1)
})

test('stops, and analyzes again on request', async ({ page }) => {
  await start(page, { engineLimit: 'infinite' })
  await expect(lines(page)).toHaveCount(3)
  await button(page, 'Stop analysis').click()
  await expect(engine(page)).toContainText('stopped')
  const frozen = await engine(page).textContent()
  await page.waitForTimeout(400)
  expect(await engine(page).textContent()).toBe(frozen)
  await button(page, 'Analyze again').click()
  await expect(button(page, 'Stop analysis')).toBeVisible()
  await expect(lines(page)).toHaveCount(3)
})

test('applies settings from the panel at once', async ({ page }) => {
  await start(page)
  await done(page)
  await button(page, 'Engine settings').click()
  await page.getByRole('slider', { name: 'Engine lines' }).fill('5')
  await expect(lines(page)).toHaveCount(5)
  await page.getByRole('slider', { name: 'Engine lines' }).fill('1')
  await done(page)
  await expect(lines(page)).toHaveCount(1)
  await page.getByText('Time', { exact: true }).click()
  await page.getByRole('slider', { name: 'Time per position' }).fill('1')
  await done(page)
  await page.getByRole('switch', { name: 'Best move arrow' }).click()
  await expect(page.locator('.cg-shapes line')).toHaveCount(0)
})

test('does not analyze a finished game', async ({ page }) => {
  await start(page)
  await importPgn(page, '1. f3 e5 2. g4 Qh4#')
  await page.keyboard.press('End')
  await expect(evaluation(page)).toHaveText('0-1')
  await expect(engine(page)).toContainText('Game over')
  await expect(bar(page)).toHaveAttribute('data-white-share', '0.000')
  await page.keyboard.press('ArrowLeft')
  await expect(evaluation(page)).toHaveText('−M1')
})

test('loads nothing until asked when automatic analysis is off', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/engines/')) requests.push(request.url())
  })
  await start(page, { engineAuto: false })
  await expect(engine(page)).toContainText('Automatic analysis off')
  await page.waitForTimeout(300)
  expect(requests).toEqual([])
  await button(page, 'Analyze position').click()
  await done(page)
  await expect(lines(page)).toHaveCount(3)
})

test('explains a failed download and recovers', async ({ page }) => {
  await page.route('**/*.wasm', (route) => route.abort())
  await start(page)
  await expect(page.getByText('Stockfish isn’t running')).toBeVisible()
  await page.unroute('**/*.wasm')
  await button(page, 'Restart engine').click()
  await done(page)
  await expect(lines(page)).toHaveCount(3)
})

test('stops calculating on other pages and resumes on return', async ({ page }) => {
  await start(page, { engineLimit: 'infinite' })
  await expect(lines(page)).toHaveCount(3)
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible()
  await page.getByRole('link', { name: 'Analysis', exact: true }).click()
  await expect(lines(page)).toHaveCount(3)
  expect(page.workers()).toHaveLength(1)
})

test('keeps the page responsive during analysis', async ({ page }) => {
  await start(page, { engineLimit: 'infinite', engineLines: 5 })
  await expect(lines(page)).toHaveCount(5)
  const longest = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let max = 0
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) max = Math.max(max, entry.duration)
        }).observe({ type: 'longtask' })
        setTimeout(() => resolve(max), 1500)
      }),
  )
  expect(longest).toBeLessThan(200)
})
