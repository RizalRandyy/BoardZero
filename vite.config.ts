import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import packageJson from './package.json' with { type: 'json' }

/** Everything named VITE_ ends up in the published files, so a private key must stop the build. */
const refusePrivateKeys: Plugin = {
  name: 'refuse-private-posthog-keys',
  config: (_config, { mode }) => {
    const key = loadEnv(mode, process.cwd()).VITE_POSTHOG_KEY?.trim()
    if (key && !key.startsWith('phc_')) {
      throw new Error('VITE_POSTHOG_KEY must be the public project API key, which starts with phc_. Never use a personal API key here.')
    }
  },
}

/** Where visitors find the code of the version they use, as the GPL requires. Vercel names the commit it builds. */
const repository = packageJson.repository.url.replace(/^git\+|\.git$/g, '')
const commit = process.env.VERCEL_GIT_COMMIT_SHA
const sourceUrl = commit ? `${repository}/tree/${commit}` : repository

export default defineConfig({
  define: { SOURCE_URL: JSON.stringify(sourceUrl) },
  plugins: [refusePrivateKeys, react(), tailwindcss()],
  // Ships third-party license texts with the site.
  build: { license: { fileName: 'licenses/third-party.txt' } },
  test: { include: ['src/**/*.test.ts'] },
})
