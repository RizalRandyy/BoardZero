import { BookOpen, ChartSpline, FolderOpen, Settings, Swords, type LucideIcon } from 'lucide-react'
import { lazy, type ComponentType } from 'react'
import { AnalysisPage } from '../features/analysis/AnalysisPage.tsx'

export interface Route {
  path: string
  label: string
  /** Label for the mobile tab bar, where space is tight. */
  shortLabel: string
  icon: LucideIcon
  component: ComponentType
}

const GameReviewPage = lazy(() => import('../features/game-review/GameReviewPage.tsx'))
const MyAnalysesPage = lazy(() => import('../features/history/MyAnalysesPage.tsx'))
const OpeningExplorerPage = lazy(() => import('../features/opening-explorer/OpeningExplorerPage.tsx'))
const SettingsPage = lazy(() => import('../features/settings/SettingsPage.tsx'))

export const ROUTES: readonly Route[] = [
  { path: '/', label: 'Analysis', shortLabel: 'Analysis', icon: Swords, component: AnalysisPage },
  { path: '/review', label: 'Game Review', shortLabel: 'Review', icon: ChartSpline, component: GameReviewPage },
  { path: '/analyses', label: 'My Analyses', shortLabel: 'Saved', icon: FolderOpen, component: MyAnalysesPage },
  { path: '/openings', label: 'Opening Explorer', shortLabel: 'Openings', icon: BookOpen, component: OpeningExplorerPage },
  { path: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, component: SettingsPage },
]
