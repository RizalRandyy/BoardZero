import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES, sanitizePreferences } from './preferences.ts'

describe('sanitizePreferences', () => {
  it.each([null, undefined, 'text', 42, []])('returns defaults for %j', (input) => {
    expect(sanitizePreferences(input)).toEqual(DEFAULT_PREFERENCES)
  })

  it('keeps valid fields and replaces only the invalid ones', () => {
    expect(
      sanitizePreferences({ theme: 'light', boardTheme: 'neon', coordinates: false, animations: 'yes' }),
    ).toEqual({ ...DEFAULT_PREFERENCES, theme: 'light', coordinates: false })
  })

  it('rejects engine values outside the supported range', () => {
    expect(sanitizePreferences({ engineDepth: 99, engineLines: 0, engineSeconds: 2.5, engineLimit: 'time' })).toEqual({
      ...DEFAULT_PREFERENCES,
      engineLimit: 'time',
    })
  })

  it('drops unknown keys', () => {
    expect(sanitizePreferences({ injected: true })).not.toHaveProperty('injected')
  })
})
