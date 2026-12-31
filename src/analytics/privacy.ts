import type { CaptureResult } from 'posthog-js/dist/module.slim.no-external'
import { pageAt } from './pages.ts'

/** What the SDK may add on its own. Everything else it collects is removed, also after an SDK update. */
const ALLOWED = new Set([
  'token', 'distinct_id', '$device_id', '$session_id', '$window_id', '$pageview_id', '$insert_id', '$time',
  '$is_identified', '$process_person_profile', '$lib', '$lib_version', '$config_defaults',
  '$browser', '$browser_version', '$os', '$os_version', '$device_type',
  '$host', '$pathname', '$current_url', '$referrer', '$referring_domain',
  '$session_entry_host', '$session_entry_pathname', '$session_entry_url', '$session_entry_referrer', '$session_entry_referring_domain',
  ...['', '$session_entry_'].flatMap((prefix) =>
    ['source', 'medium', 'campaign', 'content', 'term'].map((name) => `${prefix}utm_${name}`),
  ),
])

/** Addresses keep only the site and a known page: no query, no fragment and nothing typed by hand. */
function cleanUrl(value: unknown, keepPage: boolean): unknown {
  if (typeof value !== 'string' || value.startsWith('$')) return value
  try {
    const { origin, pathname } = new URL(value)
    return keepPage ? origin + pageAt(pathname).path : `${origin}/`
  } catch {
    return undefined
  }
}

/** Reduces an event to what is documented in docs/ANALYTICS.md. `own` are the properties BoardZero set itself. */
export function minimize(event: CaptureResult, own: ReadonlySet<string>): CaptureResult {
  const properties = Object.fromEntries(
    Object.entries(event.properties).filter(([name, value]) => (ALLOWED.has(name) || own.has(name)) && value !== null),
  )
  for (const [name, value] of Object.entries(properties)) {
    if (name.endsWith('_url')) properties[name] = cleanUrl(value, true)
    else if (name.endsWith('referrer')) properties[name] = cleanUrl(value, false)
    else if (name.endsWith('pathname')) properties[name] = pageAt(String(value)).path
  }
  const { $set: _set, $set_once: _setOnce, ...rest } = event
  return { ...rest, properties }
}
