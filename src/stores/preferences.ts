import { create } from 'zustand'
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware'

export const THEMES = ['dark', 'light'] as const
export const BOARD_THEMES = ['sage', 'teal', 'ocean', 'slate', 'graphite', 'plum', 'rose', 'walnut'] as const
export const PIECE_SETS = ['classic', 'merida', 'celtic', 'spatial', 'rhosgfx'] as const
export const DENSITIES = ['comfortable', 'compact'] as const
export const ORIENTATIONS = ['white', 'black'] as const
export const REVIEW_SPEEDS = ['fast', 'standard', 'deep'] as const
export const ENGINE_LIMITS = ['depth', 'time', 'infinite'] as const

export interface Preferences {
  theme: (typeof THEMES)[number]
  boardTheme: (typeof BOARD_THEMES)[number]
  pieceSet: (typeof PIECE_SETS)[number]
  density: (typeof DENSITIES)[number]
  orientation: (typeof ORIENTATIONS)[number]
  coordinates: boolean
  legalMoves: boolean
  lastMove: boolean
  animations: boolean
  sounds: boolean
  engineAuto: boolean
  engineLines: number
  engineLimit: (typeof ENGINE_LIMITS)[number]
  engineDepth: number
  engineSeconds: number
  bestMoveArrow: boolean
  reviewSpeed: (typeof REVIEW_SPEEDS)[number]
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'dark',
  boardTheme: 'sage',
  pieceSet: 'classic',
  density: 'comfortable',
  orientation: 'white',
  coordinates: true,
  legalMoves: true,
  lastMove: true,
  animations: true,
  sounds: true,
  engineAuto: true,
  engineLines: 3,
  engineLimit: 'depth',
  engineDepth: 18,
  engineSeconds: 5,
  bestMoveArrow: true,
  reviewSpeed: 'standard',
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.find((option) => option === value) ?? fallback
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

function integer(value: unknown, min: number, max: number, fallback: number): number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max ? (value as number) : fallback
}

/** Stored data can be stale, hand-edited or corrupt, so each field is validated on its own. */
export function sanitizePreferences(input: unknown): Preferences {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const d = DEFAULT_PREFERENCES
  return {
    theme: oneOf(THEMES, raw.theme, d.theme),
    boardTheme: oneOf(BOARD_THEMES, raw.boardTheme, d.boardTheme),
    pieceSet: oneOf(PIECE_SETS, raw.pieceSet, d.pieceSet),
    density: oneOf(DENSITIES, raw.density, d.density),
    orientation: oneOf(ORIENTATIONS, raw.orientation, d.orientation),
    coordinates: bool(raw.coordinates, d.coordinates),
    legalMoves: bool(raw.legalMoves, d.legalMoves),
    lastMove: bool(raw.lastMove, d.lastMove),
    animations: bool(raw.animations, d.animations),
    sounds: bool(raw.sounds, d.sounds),
    engineAuto: bool(raw.engineAuto, d.engineAuto),
    engineLines: integer(raw.engineLines, 1, 5, d.engineLines),
    engineLimit: oneOf(ENGINE_LIMITS, raw.engineLimit, d.engineLimit),
    engineDepth: integer(raw.engineDepth, 8, 30, d.engineDepth),
    engineSeconds: integer(raw.engineSeconds, 1, 60, d.engineSeconds),
    bestMoveArrow: bool(raw.bestMoveArrow, d.bestMoveArrow),
    reviewSpeed: oneOf(REVIEW_SPEEDS, raw.reviewSpeed, d.reviewSpeed),
  }
}

/** Private modes and blocked storage throw on access; preferences then last for the session only. */
const safeStorage: StateStorage = {
  getItem: (key) => {
    try {
      const value = localStorage.getItem(key)
      if (value !== null) JSON.parse(value)
      return value
    } catch {
      return null
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value)
    } catch {
      // Not persisted; the in-memory state still applies.
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key)
    } catch {
      // Nothing to remove.
    }
  },
}

interface PreferencesState extends Preferences {
  update: (patch: Partial<Preferences>) => void
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      ...DEFAULT_PREFERENCES,
      update: (patch) => set(patch),
    }),
    {
      // index.html reads this key and shape before first paint.
      name: 'boardzero.preferences',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ update: _update, ...preferences }) => preferences,
      merge: (persisted, current) => ({ ...current, ...sanitizePreferences(persisted) }),
    },
  ),
)

const THEME_COLORS = { dark: '#121614', light: '#dce1da' } as const

export function applyPreferences(preferences: Preferences): void {
  const { dataset } = document.documentElement
  dataset.theme = preferences.theme
  dataset.board = preferences.boardTheme
  dataset.pieces = preferences.pieceSet
  dataset.density = preferences.density
  dataset.motion = preferences.animations ? 'on' : 'off'
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[preferences.theme])
}
