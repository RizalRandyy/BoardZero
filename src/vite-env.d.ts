/// <reference types="vite/client" />

/** Set in vite.config.ts. */
declare const SOURCE_URL: string

interface ImportMetaEnv {
  readonly VITE_POSTHOG_KEY?: string
  readonly VITE_POSTHOG_HOST?: string
  readonly VITE_POSTHOG_LOCAL?: string
}
