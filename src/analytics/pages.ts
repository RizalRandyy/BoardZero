import { normalizePath } from '../app/path.ts'
import type { EventName, PageName } from './events.ts'

const PAGES: Readonly<Record<string, { name: PageName; opened?: EventName & `${string}_opened` }>> = {
  '/': { name: 'analysis', opened: 'analysis_opened' },
  '/review': { name: 'game_review', opened: 'game_review_opened' },
  '/analyses': { name: 'my_analyses' },
  '/openings': { name: 'opening_explorer', opened: 'opening_explorer_opened' },
  '/settings': { name: 'settings', opened: 'settings_opened' },
}

/** The page for a path. Unknown paths share one name, because an address can contain anything. */
export function pageAt(pathname: string) {
  const path = normalizePath(pathname)
  const page = PAGES[path]
  return page ? { ...page, path } : { name: 'not_found' as const, opened: undefined, path: '/not-found' }
}
