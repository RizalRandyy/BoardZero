import { Link } from '../../app/router.tsx'
import { ROUTES } from '../../app/routes.ts'

export function MobileTabBar({ path }: { path: string }) {
  return (
    <nav
      aria-label="Main"
      className="sticky bottom-0 z-10 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ROUTES.map(({ path: href, label, shortLabel, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-label={label}
          aria-current={href === path ? 'page' : undefined}
          className="flex h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-accent"
        >
          <Icon aria-hidden size={20} />
          {shortLabel}
        </Link>
      ))}
    </nav>
  )
}
