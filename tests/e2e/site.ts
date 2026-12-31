/** The address under test. Set SITE_URL to run the tests against a deployed site. */
export const SITE_URL = (process.env.SITE_URL ?? 'http://localhost:4319').replace(/\/+$/, '')
