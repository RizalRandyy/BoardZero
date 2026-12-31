import { defineConfig } from '@playwright/test'
import { SITE_URL } from './tests/e2e/site.ts'

const PORT = 4319
const deployed = process.env.SITE_URL !== undefined
/** A second build with analytics switched on. Its host does not exist, so nothing can reach a real project. */
const ANALYTICS_PORT = 4321
const ANALYTICS_DIST = 'node_modules/.cache/analytics-dist'

// Runs against the production build, or a deployed site if SITE_URL is set, using the Google Chrome already installed on the machine.
export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: deployed ? 'analytics.spec.ts' : 'deployment.spec.ts',
  fullyParallel: true,
  workers: 6,
  timeout: 20_000,
  use: {
    channel: 'chrome',
    baseURL: SITE_URL,
    // Only engine.spec.ts needs Stockfish; elsewhere it would just compete for the CPU.
    storageState: {
      cookies: [],
      origins: [
        {
          origin: SITE_URL,
          localStorage: [{ name: 'boardzero.preferences', value: '{"state":{"engineAuto":false},"version":1}' }],
        },
      ],
    },
  },
  webServer: deployed ? [] : [
    {
      command: `npm run preview -- --port ${PORT} --strictPort`,
      port: PORT,
      reuseExistingServer: false,
    },
    {
      command: `npx vite build --logLevel warn --outDir ${ANALYTICS_DIST} && npx vite preview --outDir ${ANALYTICS_DIST} --port ${ANALYTICS_PORT} --strictPort --bypass-lock`,
      port: ANALYTICS_PORT,
      reuseExistingServer: false,
      env: { VITE_POSTHOG_KEY: 'phc_test', VITE_POSTHOG_HOST: 'https://posthog.invalid', VITE_POSTHOG_LOCAL: 'true' },
    },
  ],
})
