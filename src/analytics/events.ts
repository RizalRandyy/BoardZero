/** Who asked for an engine search. "line" is the button that analyzes every missing move of the game. */
export type EngineTrigger = 'automatic' | 'manual' | 'line'

export type PageName = 'analysis' | 'game_review' | 'my_analyses' | 'opening_explorer' | 'settings' | 'not_found'

type None = Record<never, never>
interface EngineRun {
  trigger: EngineTrigger
  engine_depth: number
  /** Seconds. */
  analysis_duration: number
}

/**
 * Every event BoardZero can send, with all of its properties. Values are numbers or words from a fixed
 * list. Never add games, positions, moves, names or anything the visitor typed.
 */
export interface AnalyticsEvents {
  /** Sent under PostHog's own name for page views, `$pageview`, which its web analytics is built on. */
  page_viewed: None
  page_navigation: { previous_page: PageName }
  website_session_started: { visitor_type: 'new' | 'returning' }

  analysis_opened: None
  /** The first thing done with a game: a move on the board, an imported game or a loaded position. */
  analysis_started: { source: 'move' | 'pgn' | 'fen' }
  move_played: None
  board_flipped: { method: 'button' | 'keyboard' }

  engine_analysis_started: { trigger: EngineTrigger }
  engine_analysis_completed: EngineRun
  engine_analysis_cancelled: EngineRun
  engine_analysis_failed: { trigger: EngineTrigger | 'review' }

  game_review_opened: None
  game_review_started: { review_speed: string; move_count_bucket: string }
  game_review_completed: { review_speed: string; move_count_bucket: string; review_duration: number }

  opening_explorer_opened: None
  opening_searched: { has_results: boolean }

  pgn_imported: { import_status: 'complete' | 'partial'; destination: 'board' | 'library'; game_count_bucket: string }
  pgn_exported: { export_status: 'complete'; export_type: 'download' | 'copy' | 'review' | 'library'; game_count_bucket: string }
  pgn_import_failed: { import_status: 'failed'; destination: 'board' | 'library' }

  analysis_saved: { move_count_bucket: string }
  analysis_opened_from_history: None
  analysis_deleted: { scope: 'one' | 'all' }

  settings_opened: None
  theme_changed: { theme_name: string }
  board_settings_changed: { setting_name: string; setting_value: string }
}

export type EventName = keyof AnalyticsEvents

/** Sent as `feature_name`, so that one report can compare the parts of the app. */
export const FEATURES: Readonly<Record<EventName, string>> = {
  page_viewed: 'website',
  page_navigation: 'website',
  website_session_started: 'website',
  analysis_opened: 'analysis',
  analysis_started: 'analysis',
  move_played: 'analysis',
  board_flipped: 'analysis',
  engine_analysis_started: 'stockfish',
  engine_analysis_completed: 'stockfish',
  engine_analysis_cancelled: 'stockfish',
  engine_analysis_failed: 'stockfish',
  game_review_opened: 'game_review',
  game_review_started: 'game_review',
  game_review_completed: 'game_review',
  opening_explorer_opened: 'opening_explorer',
  opening_searched: 'opening_explorer',
  pgn_imported: 'pgn',
  pgn_exported: 'pgn',
  pgn_import_failed: 'pgn',
  analysis_saved: 'history',
  analysis_opened_from_history: 'history',
  analysis_deleted: 'history',
  settings_opened: 'settings',
  theme_changed: 'settings',
  board_settings_changed: 'settings',
}

function bucket(count: number, limits: readonly number[]): string {
  let from = 1
  if (count < from) return '0'
  for (const limit of limits) {
    if (count <= limit) return from === limit ? String(limit) : `${from}-${limit}`
    from = limit + 1
  }
  return `${from}+`
}

/** Ranges instead of exact counts, which could help to recognize a game. */
export const moveBucket = (halfMoves: number) => bucket(Math.ceil(halfMoves / 2), [10, 20, 40, 60, 100])
export const gameBucket = (games: number) => bucket(games, [1, 10, 100, 1000])
