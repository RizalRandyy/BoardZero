import { describe, expect, it } from 'vitest'
import type { CaptureResult } from 'posthog-js/dist/module.slim.no-external'
import { readConfig } from './config.ts'
import { gameBucket, moveBucket } from './events.ts'
import { pageAt } from './pages.ts'
import { minimize } from './privacy.ts'

describe('analytics', () => {
  it('only runs on the real site', () => {
    const env = { VITE_POSTHOG_KEY: 'phc_a', VITE_POSTHOG_HOST: 'https://eu.i.posthog.com/', PROD: true }
    expect(readConfig(env, 'https:')).toEqual({ key: 'phc_a', host: 'https://eu.i.posthog.com', local: false })
    expect(readConfig(env, 'http:'), 'preview on this machine').toBeNull()
    expect(readConfig({ ...env, PROD: false }, 'https:'), 'development').toBeNull()
    expect(readConfig({ ...env, PROD: false, VITE_POSTHOG_LOCAL: 'true' }, 'http:')?.local).toBe(true)
    expect(readConfig({ PROD: true }, 'https:'), 'not set up').toBeNull()
    expect(readConfig({ ...env, VITE_POSTHOG_KEY: 'phx_private' }, 'https:'), 'personal key').toBeNull()
    expect(readConfig({ ...env, VITE_POSTHOG_HOST: 'eu.i.posthog.com' }, 'https:')).toBeNull()
  })

  it('reports ranges instead of exact counts', () => {
    expect([0, 1, 20, 21, 80, 81, 200, 201].map(moveBucket)).toEqual(['0', '1-10', '1-10', '11-20', '21-40', '41-60', '61-100', '101+'])
    expect([1, 2, 10, 11, 1000, 1001].map(gameBucket)).toEqual(['1', '2-10', '2-10', '11-100', '101-1000', '1001+'])
  })

  it('never passes on an unknown address', () => {
    expect(pageAt('/review/')).toMatchObject({ name: 'game_review', path: '/review' })
    expect(pageAt('/1.%20e4%20e5')).toMatchObject({ name: 'not_found', path: '/not-found' })
  })

  it('removes everything that is not documented', () => {
    const event = {
      uuid: 'u', event: 'move_played', $set_once: { $initial_current_url: 'x' }, $set: { a: 1 },
      properties: {
        token: 'phc_a', distinct_id: 'd', page_name: 'analysis', $browser: 'Chrome', utm_source: 'news',
        $raw_user_agent: 'x', $screen_width: 1, $timezone: 'Asia/Jakarta', gclid: 'x', pgn: '1. e4',
        $current_url: 'https://boardzero.app/review?fen=8/8#x', $pathname: '/typed text',
        $referrer: 'https://example.com/private/page?q=1', $session_entry_referrer: '$direct', $session_entry_url: 'nonsense',
      },
    } as unknown as CaptureResult
    expect(minimize(event, new Set(['page_name']))).toEqual({
      uuid: 'u', event: 'move_played',
      properties: {
        token: 'phc_a', distinct_id: 'd', page_name: 'analysis', $browser: 'Chrome', utm_source: 'news',
        $current_url: 'https://boardzero.app/review', $pathname: '/not-found',
        $referrer: 'https://example.com/', $session_entry_referrer: '$direct', $session_entry_url: undefined,
      },
    })
  })
})
