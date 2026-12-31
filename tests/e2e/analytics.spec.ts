import { gunzipSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'
import { SITE_URL } from './site.ts'

const SITE = 'http://localhost:4321'
test.use({ baseURL: SITE, storageState: { cookies: [], origins: [] } })

let errors: string[]
test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
})
test.afterEach(() => expect(errors).toEqual([]))

interface Sent {
  event: string
  properties: Record<string, unknown>
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const notice = (page: Page) => page.getByRole('region', { name: 'Analytics consent' })
const PGN = '[White "Secretname"]\n[Black "Ben"]\n\n1. e4 e5 2. Nf3 Nc6 *'

/** Stands in for PostHog. Every request to another site is recorded, whatever it is. */
async function mock(page: Page, reply: 'ok' | 'offline' | 'error' = 'ok') {
  const events: Sent[] = []
  const requests: string[] = []
  await page.context().route((url) => url.origin !== SITE, async (route) => {
    const request = route.request()
    requests.push(request.url())
    const body = request.postDataBuffer()
    if (body) {
      const text = body[0] === 0x1f ? gunzipSync(body).toString() : body.toString()
      const json = JSON.parse(text.startsWith('data=') ? Buffer.from(decodeURIComponent(text.slice(5)), 'base64').toString() : text) as Sent | Sent[] | { batch: Sent[] }
      events.push(...('batch' in json ? json.batch : [json].flat()))
    }
    if (reply === 'offline') await route.abort('internetdisconnected')
    else await route.fulfill({ status: reply === 'ok' ? 200 : 503, headers: { 'access-control-allow-origin': '*' }, json: { status: 1 } })
  })
  const names = () => events.map(({ event }) => event)
  const count = (name: string) => names().filter((event) => event === name).length
  const wait = (name: string, times = 1) => expect.poll(() => count(name), { message: name, timeout: 12_000 }).toBe(times)
  return { events, requests, names, count, wait }
}

const engine = (page: Page, engineAuto: boolean, rest: object = {}) =>
  page.addInitScript((state) => {
    if (!localStorage.getItem('boardzero.preferences')) localStorage.setItem('boardzero.preferences', JSON.stringify({ state, version: 1 }))
  }, { engineAuto, engineDepth: 8, ...rest })

const consent = (page: Page, value: string) => page.addInitScript((choice) => localStorage.setItem('boardzero.analytics-consent', choice), value)

const storedIds = (page: Page) =>
  page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((key) => /ph_|analytics-session/.test(key)))

async function importGame(page: Page) {
  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill(PGN)
  await button(page, 'Import').click()
}

test('loads and sends nothing before consent, then only after it is given', async ({ page }) => {
  await engine(page, false)
  const posthog = await mock(page)
  const scripts: string[] = []
  page.on('request', (request) => scripts.push(request.url()))
  await page.goto('/')
  await expect(notice(page)).toBeVisible()
  await importGame(page)
  await link(page, 'Game Review').click()
  await link(page, 'Analysis').click()
  await page.waitForTimeout(4000)
  expect(posthog.requests).toEqual([])
  expect(scripts.filter((url) => /posthog|module\.slim/.test(url)), 'the SDK is not even downloaded').toEqual([])
  expect(await storedIds(page)).toEqual([])

  await button(page, 'Accept analytics').click()
  await expect(notice(page)).toBeHidden()
  await posthog.wait('$pageview')
  await posthog.wait('website_session_started')
  expect(posthog.names().toSorted(), 'nothing from before is sent').toEqual(['$pageview', 'analysis_opened', 'website_session_started'])
  expect(await page.context().cookies()).toEqual([])
  expect(posthog.requests.every((url) => url.startsWith('https://posthog.invalid/'))).toBe(true)
})

test('rejecting is remembered and changes nothing else', async ({ page }) => {
  await engine(page, true)
  const posthog = await mock(page)
  await page.goto('/')
  await button(page, 'Reject analytics').click()
  await expect(notice(page)).toBeHidden()
  await page.reload()
  await expect(page.getByTestId('best-move')).not.toHaveText('–', { timeout: 15_000 })
  await expect(notice(page)).toBeHidden()
  await importGame(page)
  await expect(page.getByRole('region', { name: 'Move list' })).toContainText('Nc6')
  await page.waitForTimeout(3500)
  expect(posthog.requests).toEqual([])
  expect(await storedIds(page)).toEqual([])
})

test('counts pages and visits once, for a returning visitor with consent', async ({ page }) => {
  await engine(page, false)
  await consent(page, 'granted')
  const posthog = await mock(page)
  await page.goto('/?utm_source=newsletter&fen=private#x', { referer: 'https://example.com/some/path?q=private' })
  await expect(notice(page)).toBeHidden()
  await posthog.wait('website_session_started')
  await link(page, 'Settings').click()
  await link(page, 'Settings').click()
  await link(page, 'Opening Explorer').click()
  await page.goBack()
  await posthog.wait('$pageview', 4)
  await posthog.wait('page_navigation', 3)
  const views = posthog.events.filter(({ event }) => event === '$pageview').map(({ properties }) => properties)
  expect(views.map(({ $pathname }) => $pathname)).toEqual(['/', '/settings', '/openings', '/settings'])
  expect(views[0]).toMatchObject({ page_name: 'analysis', utm_source: 'newsletter', $current_url: `${SITE}/`, $referrer: 'https://example.com/', $referring_domain: 'example.com', $device_type: 'Desktop', $browser: 'Chrome' })
  expect(posthog.count('settings_opened')).toBe(2)
  expect(posthog.events.find(({ event }) => event === 'website_session_started')!.properties.visitor_type).toBe('new')

  await page.goto('/')
  await posthog.wait('$pageview', 5)
  await page.waitForTimeout(3500)
  expect(posthog.count('website_session_started'), 'a reload is not a new visit').toBe(1)
  expect(new Set(posthog.events.map(({ properties }) => properties.distinct_id)).size).toBe(1)
  expect(JSON.stringify(posthog.events)).not.toContain('private')
})

test('counts what is done, without any chess content', async ({ page }) => {
  test.setTimeout(40_000)
  await engine(page, false)
  await consent(page, 'granted')
  const posthog = await mock(page)
  await page.goto('/')
  const board = (await page.getByTestId('board-surface').boundingBox())!
  const click = (file: number, rank: number) =>
    page.mouse.click(board.x + ((file + 0.5) * board.width) / 8, board.y + ((8 - rank + 0.5) * board.height) / 8)
  await click(4, 2)
  await click(4, 4)
  await expect(page.getByRole('region', { name: 'Move list' })).toContainText('e4')
  await click(4, 7)
  await click(4, 5)
  await expect(page.getByRole('region', { name: 'Move list' })).toContainText('e5')
  await button(page, 'Flip board').click()
  await page.keyboard.press('f')
  // Going through a game is not playing it.
  await page.keyboard.press('Home')
  await page.keyboard.press('End')

  await button(page, 'Import PGN').click()
  await page.getByLabel('Paste one or more games').fill('this is not a game')
  await button(page, 'Import').click()
  await page.getByLabel('Paste one or more games').fill(PGN)
  await button(page, 'Import').click()
  await button(page, 'Download PGN').click()
  await button(page, 'Save').click()
  await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click()
  await expect(button(page, 'Saved')).toBeVisible()
  await link(page, 'My Analyses').click()
  await page.getByRole('list', { name: 'Saved analyses' }).getByRole('button').first().click()
  await link(page, 'My Analyses').click()
  await button(page, /^Delete Secretname/).click()
  await button(page, 'Delete').click()
  await link(page, 'Opening Explorer').click()
  await page.getByLabel('Find an opening').pressSequentially('najdorf', { delay: 30 })
  await posthog.wait('opening_searched')
  await link(page, 'Settings').click()
  await page.getByText('Light', { exact: true }).click()
  await page.getByRole('radiogroup', { name: 'Board theme' }).getByText('Ocean').click()
  await posthog.wait('board_settings_changed')

  const once = ['analysis_opened_from_history', 'analysis_saved', 'analysis_deleted', 'pgn_imported', 'pgn_exported', 'pgn_import_failed', 'opening_searched', 'theme_changed', 'board_settings_changed']
  for (const name of once) expect.soft(posthog.count(name), name).toBe(1)
  expect(posthog.count('move_played')).toBe(2)
  expect(posthog.count('board_flipped')).toBe(2)
  expect(posthog.count('analysis_started'), 'one for each game').toBe(2)

  const text = JSON.stringify(posthog.events)
  for (const content of ['Secretname', 'Nf3', 'najdorf', 'not a game', 'rnbq', 'e2e4', '$set', '$raw_user_agent', '$screen', '$timezone']) {
    expect.soft(text, content).not.toContain(content)
  }
  // The complete list of properties that ever leave the browser.
  console.log([...new Set(posthog.events.flatMap(({ properties }) => Object.keys(properties)))].toSorted().join(' '))
})

test('follows the engine without disturbing it', async ({ page }) => {
  test.setTimeout(45_000)
  await engine(page, true, { reviewSpeed: 'fast' })
  await consent(page, 'granted')
  const posthog = await mock(page)
  await page.goto('/')
  await posthog.wait('engine_analysis_completed')
  // Automatic analysis of further positions of the same game is not counted again.
  await importGame(page)
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowLeft')
  await posthog.wait('engine_analysis_started', 2)
  await expect(button(page, 'Analyze again')).toBeVisible()
  await button(page, 'Analyze again').click()
  await posthog.wait('engine_analysis_completed', 3)
  const manual = posthog.events.findLast(({ event }) => event === 'engine_analysis_completed')!.properties
  expect(manual).toMatchObject({ trigger: 'manual', engine_depth: 8, feature_name: 'stockfish' })
  expect(manual.analysis_duration).toBeGreaterThanOrEqual(0)

  await button(page, 'Engine settings').click()
  await page.getByText('Never', { exact: true }).click()
  await button(page, 'Stop analysis').click()
  await button(page, 'Analyze again').click()
  await button(page, 'Stop analysis').click()
  await posthog.wait('engine_analysis_cancelled')

  await link(page, 'Game Review').click()
  await button(page, /^(Start review|Review game)/).click()
  await posthog.wait('game_review_completed')
  expect(posthog.events.find(({ event }) => event === 'game_review_completed')!.properties).toMatchObject({ review_speed: 'fast', move_count_bucket: '1-10' })
  expect(posthog.count('game_review_started')).toBe(1)
  expect(posthog.count('engine_analysis_failed')).toBe(0)
})

test('reports an engine that can’t start', async ({ page }) => {
  await engine(page, true)
  await consent(page, 'granted')
  const posthog = await mock(page)
  await page.route('**/engines/**', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByText('Stockfish isn’t running')).toBeVisible({ timeout: 15_000 })
  await posthog.wait('engine_analysis_failed')
})

test('changing the decision takes effect at once, also in other tabs', async ({ page, context }) => {
  await engine(page, false)
  const posthog = await mock(page)
  await page.goto('/')
  await button(page, 'Accept analytics').click()
  await posthog.wait('website_session_started')
  const firstId = posthog.events[0]!.properties.distinct_id
  const other = await context.newPage()
  await other.goto('/')
  await posthog.wait('$pageview', 2)

  await link(page, 'Settings').click()
  await posthog.wait('settings_opened')
  await page.getByRole('switch', { name: 'Usage analytics' }).click()
  await page.waitForTimeout(3500)
  const before = posthog.events.length
  await page.getByText('Light', { exact: true }).click()
  await link(other, 'Game Review').click()
  await page.waitForTimeout(3500)
  expect(posthog.events.length).toBe(before)
  expect(await storedIds(page)).toEqual([])
  await other.close()

  await page.getByRole('switch', { name: 'Usage analytics' }).click()
  await posthog.wait('settings_opened', 2)
  expect(posthog.events.at(-1)!.properties.distinct_id, 'a new random ID').not.toBe(firstId)
})

for (const reply of ['offline', 'error'] as const) {
  test(`works the same when PostHog is unavailable (${reply})`, async ({ page }) => {
    await engine(page, true)
    await consent(page, 'granted')
    const posthog = await mock(page, reply)
    await page.goto('/')
    await expect.poll(() => posthog.requests.length, { timeout: 12_000 }).toBeGreaterThan(0)
    await importGame(page)
    await page.keyboard.press('End')
    await expect(page.getByTestId('best-move')).not.toHaveText('–', { timeout: 15_000 })
    const download = page.waitForEvent('download')
    await button(page, 'Download PGN').click()
    expect((await download).suggestedFilename()).toContain('.pgn')
  })
}

test('works when the SDK itself is blocked', async ({ page }) => {
  await engine(page, false)
  await consent(page, 'granted')
  await mock(page)
  await page.route(/module\.slim|posthog/, (route) => route.abort())
  await page.goto('/')
  await importGame(page)
  await page.waitForTimeout(3500)
  await expect(page.getByRole('region', { name: 'Move list' })).toContainText('Nc6')
})

test('a site without analytics asks nothing', async ({ page }) => {
  await page.goto(`${SITE_URL}/settings`)
  await expect(page.getByText('Not set up on this site.')).toBeVisible()
  await expect(notice(page)).toBeHidden()
})
