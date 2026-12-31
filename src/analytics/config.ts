interface AnalyticsEnv {
  VITE_POSTHOG_KEY?: string
  VITE_POSTHOG_HOST?: string
  VITE_POSTHOG_LOCAL?: string
  PROD: boolean
}

export interface AnalyticsConfig {
  key: string
  host: string
  /** Also runs outside the deployed site, for a separate test project. */
  local: boolean
}

/**
 * Null when nothing may be sent. Development servers, previews on this machine and automated tests must
 * never reach the owner's statistics, so only a production build served over HTTPS counts as the real site.
 */
export function readConfig(env: AnalyticsEnv, protocol: string): AnalyticsConfig | null {
  const key = env.VITE_POSTHOG_KEY?.trim() ?? ''
  const host = env.VITE_POSTHOG_HOST?.trim().replace(/\/+$/, '') ?? ''
  const local = env.VITE_POSTHOG_LOCAL === 'true'
  // Project API keys start with phc_. Anything else, such as a personal key, does not belong in a browser.
  if (!key.startsWith('phc_') || !host.startsWith('https://')) return null
  return local || (env.PROD && protocol === 'https:') ? { key, host, local } : null
}
