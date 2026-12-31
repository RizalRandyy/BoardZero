import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { SITE_URL } from './site.ts'

// What only the real host can show. Runs only with SITE_URL set.
const ENGINE = '/engines/stockfish-19.0.2/stockfish-19-lite-single'

test('redirects to HTTPS', async ({ request }) => {
  const response = await request.get(SITE_URL.replace('https:', 'http:'), { maxRedirects: 0 })
  expect(response.status()).toBe(308)
  expect(response.headers().location).toMatch(/^https:/)
})

test('serves the app at every address, always fresh', async ({ request }) => {
  for (const path of ['/', '/review', '/analyses', '/openings', '/settings', '/no-such-page']) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['content-type'], path).toContain('text/html')
    expect(response.headers()['cache-control'], path).toContain('max-age=0')
  }
})

test('serves versioned files with the right type and long caching', async ({ request }) => {
  const html = await (await request.get('/')).text()
  const script = /src="(\/assets\/[^"]+\.js)"/.exec(html)![1]!
  for (const [path, type] of [
    [script, /javascript/],
    [`${ENGINE}.js`, /javascript/],
    [`${ENGINE}.wasm`, /application\/wasm/],
  ] as const) {
    const response = await request.get(path)
    expect(response.status(), path).toBe(200)
    expect(response.headers()['content-type'], path).toMatch(type)
    expect(response.headers()['cache-control'], path).toContain('immutable')
    expect(response.headers()['x-content-type-options'], path).toBe('nosniff')
  }
})

test('answers a missing file with an error instead of the page', async ({ request }) => {
  for (const path of ['/assets/gone.js', '/engines/gone.wasm', '/pieces/gone.svg']) {
    expect((await request.get(path)).status(), path).toBe(404)
  }
})

test('publishes the unmodified engine files', async ({ request }) => {
  for (const extension of ['js', 'wasm']) {
    const served = await (await request.get(`${ENGINE}.${extension}`)).body()
    expect(served.equals(await readFile(`public${ENGINE}.${extension}`))).toBe(true)
  }
})

test('links to the exact source code of this version', async ({ page, request }) => {
  await page.goto('/settings')
  const source = await page.getByRole('link', { name: 'View source code' }).getAttribute('href')
  expect(source).toMatch(/\/tree\/[0-9a-f]{40}$/)
  expect((await request.get(source!)).status()).toBe(200)
})
