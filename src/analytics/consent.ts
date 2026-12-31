import { create } from 'zustand'

export type Consent = 'unset' | 'granted' | 'denied'

const KEY = 'boardzero.analytics-consent'

const parse = (value: string | null): Consent => (value === 'granted' || value === 'denied' ? value : 'unset')

function stored(): Consent {
  try {
    return parse(localStorage.getItem(KEY))
  } catch {
    return 'unset'
  }
}

/** The visitor's decision. It is kept apart from the other settings, so backups never carry it to another browser. */
export const useConsent = create<{ consent: Consent }>()(() => ({ consent: stored() }))

export function setConsent(consent: 'granted' | 'denied'): void {
  try {
    localStorage.setItem(KEY, consent)
  } catch {
    // Storage is blocked: the decision then lasts until the page is closed.
  }
  useConsent.setState({ consent })
}

/** Follows decisions made in other tabs. */
export function followConsent(): void {
  window.addEventListener('storage', ({ key, newValue }) => {
    // A null key means that all site data was cleared.
    if (key === KEY || key === null) useConsent.setState({ consent: parse(newValue) })
  })
}
