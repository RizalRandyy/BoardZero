import type { PostHog } from 'posthog-js/dist/module.slim.no-external'
import { onNavigate } from '../app/router.tsx'
import { readConfig } from './config.ts'
import { followConsent, useConsent } from './consent.ts'
import { FEATURES, type AnalyticsEvents, type EventName } from './events.ts'
import { pageAt } from './pages.ts'
import { minimize } from './privacy.ts'

const SESSION_KEY = 'boardzero.analytics-session'
const MAX_WAITING = 200

const config = readConfig(import.meta.env, window.location.protocol)

/** False when this copy of the site has no analytics at all, so there is nothing to ask consent for. */
export const analyticsAvailable = config !== null

let client: PostHog | null = null
let loading = false
/** Events from before the SDK has loaded. Only filled once consent is given. */
let waiting: { name: string; properties: Record<string, unknown>; timestamp: Date }[] = []
/** Names of all properties that BoardZero itself has sent. */
const own = new Set<string>()

const allowed = () => config !== null && useConsent.getState().consent === 'granted'

function send(name: string, properties: Record<string, unknown>, timestamp: Date): void {
  try {
    client?.capture(name, properties, { timestamp })
  } catch (cause) {
    console.warn('Analytics event skipped', cause)
  }
}

/** Records one thing the visitor did. Does nothing without consent, and never throws or waits. */
export function track<Name extends EventName>(
  name: Name,
  ...[details]: Record<never, never> extends AnalyticsEvents[Name] ? [] : [AnalyticsEvents[Name]]
): void {
  if (!allowed()) return
  const { name: page, path } = pageAt(window.location.pathname)
  const properties = {
    ...details,
    feature_name: FEATURES[name],
    page_name: page,
    // Set here because the page can already be another one by the time the SDK has loaded.
    $pathname: path,
    $current_url: window.location.origin + path,
  }
  for (const property of Object.keys(properties)) own.add(property)
  const event = { name: name === 'page_viewed' ? '$pageview' : name, properties, timestamp: new Date() }
  if (client) send(event.name, event.properties, event.timestamp)
  else if (waiting.length < MAX_WAITING) waiting.push(event)
}

/** Counts each PostHog session once, also when it spans several tabs or reloads. */
function onSession(id: string): void {
  if (!allowed()) return
  try {
    const last = localStorage.getItem(SESSION_KEY)
    if (last === id) return
    localStorage.setItem(SESSION_KEY, id)
    // Not from inside the SDK, which is still working on the event that opened the session.
    queueMicrotask(() => track('website_session_started', { visitor_type: last ? 'returning' : 'new' }))
  } catch {
    // Without storage a session can't be told from a reload, so it is not counted.
  }
}

async function load(): Promise<void> {
  if (!config || client || loading) return
  loading = true
  try {
    const { posthog } = await import('posthog-js/dist/module.slim.no-external')
    if (!allowed()) return
    client = posthog.init(config.key, {
      api_host: config.host,
      defaults: '2026-08-30',
      // Only events sent by track() are wanted.
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_performance: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      rageclick: false,
      disable_session_recording: true,
      disable_surveys: true,
      disable_product_tours: true,
      disable_conversations: true,
      disable_web_experiments: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      // A random ID in localStorage: no cookies, no profiles, no fingerprint.
      persistence: 'localStorage',
      person_profiles: 'never',
      internal_or_test_user_hostname: null,
      // Test browsers count as bots, which the SDK ignores by default.
      opt_out_useragent_filter: config.local,
      before_send: (event) => (event && allowed() ? minimize(event, own) : null),
      on_request_error: () => undefined,
    })
    client.onSessionId(onSession)
    for (const { name, properties, timestamp } of waiting) send(name, properties, timestamp)
  } catch (cause) {
    // Offline or blocked. Analytics stays off until the next visit; nothing else depends on it.
    console.warn('Analytics is not available', cause)
  } finally {
    waiting = []
    loading = false
  }
}

/** Forgets the visitor: a later consent starts with a new random ID. */
function forget(): void {
  waiting = []
  try {
    client?.reset(true)
    client?.set_config({ disable_persistence: true })
    for (const storage of [localStorage, sessionStorage]) {
      for (const key of Object.keys(storage)) if (/^(__)?ph_/.test(key)) storage.removeItem(key)
    }
    localStorage.removeItem(SESSION_KEY)
  } catch (cause) {
    console.warn('Analytics data could not be cleared', cause)
  }
}

let shownPath: string | null = null

function trackPage(): void {
  if (!allowed()) return
  const page = pageAt(window.location.pathname)
  if (page.path === shownPath) return
  const previous = shownPath
  shownPath = page.path
  track('page_viewed')
  if (previous !== null) track('page_navigation', { previous_page: pageAt(previous).name })
  if (page.opened) track(page.opened as 'analysis_opened')
}

const whenIdle = (run: () => void) =>
  'requestIdleCallback' in window ? window.requestIdleCallback(run, { timeout: 3000 }) : setTimeout(run, 500)

/** Call once when the app starts. Without consent this loads nothing and sends nothing. */
export function startAnalytics(): void {
  if (!config) return
  followConsent()
  onNavigate(trackPage)

  const begin = () => {
    client?.set_config({ disable_persistence: false })
    trackPage()
    // The board and the engine come first.
    whenIdle(() => void load())
  }
  if (allowed()) begin()
  useConsent.subscribe(({ consent }, previous) => {
    if (consent === previous.consent) return
    if (consent === 'granted') begin()
    else {
      shownPath = null
      forget()
    }
  })
}
