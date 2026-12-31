import { Moon, Sun } from 'lucide-react'
import { track } from '../../analytics/analytics.ts'
import { Link } from '../../app/router.tsx'
import { ROUTES } from '../../app/routes.ts'
import { usePreferences } from '../../stores/preferences.ts'
import { IconButton } from '../common/Button.tsx'
import { Logo } from './Logo.tsx'

export function AppHeader({ path }: { path: string }) {
  const theme = usePreferences((state) => state.theme)
  const update = usePreferences((state) => state.update)
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-surface px-3 md:px-4">
      <Link href="/" aria-label="BoardZero home" className="rounded-md">
        <Logo />
      </Link>
      <nav aria-label="Main" className="hidden h-full md:flex">
        {ROUTES.map((route) => (
          <Link
            key={route.path}
            href={route.path}
            aria-label={route.label}
            aria-current={route.path === path ? 'page' : undefined}
            className="flex items-center border-b-2 border-transparent px-2.5 font-medium text-muted transition-colors hover:text-ink aria-[current=page]:border-accent aria-[current=page]:text-ink lg:px-3"
          >
            <span className="lg:hidden">{route.shortLabel}</span>
            <span className="hidden lg:inline">{route.label}</span>
          </Link>
        ))}
      </nav>
      <IconButton
        icon={theme === 'dark' ? Sun : Moon}
        label={`Switch to ${nextTheme} theme`}
        className="ml-auto"
        onClick={() => {
          update({ theme: nextTheme })
          track('theme_changed', { theme_name: nextTheme })
        }}
      />
    </header>
  )
}
