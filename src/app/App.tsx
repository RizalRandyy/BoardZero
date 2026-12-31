import { Suspense, useEffect } from 'react'
import { EmptyState } from '../components/common/EmptyState.tsx'
import { ErrorBoundary } from '../components/common/ErrorBoundary.tsx'
import { AppHeader } from '../components/navigation/AppHeader.tsx'
import { ConsentNotice } from '../components/privacy/ConsentNotice.tsx'
import { MobileTabBar } from '../components/navigation/MobileTabBar.tsx'
import { Link, usePath } from './router.tsx'
import { ROUTES } from './routes.ts'

export function App() {
  const path = usePath()
  const route = ROUTES.find((candidate) => candidate.path === path)
  const title = route?.label ?? 'Page not found'

  useEffect(() => {
    document.title = `${title} · BoardZero`
  }, [title])

  const Page = route?.component
  return (
    <div className="flex min-h-full flex-col md:h-full">
      <a
        href="#main"
        className="sr-only z-20 rounded-md bg-accent px-3 py-2 font-semibold text-on-accent focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AppHeader path={path} />
      <ConsentNotice />
      <main id="main" tabIndex={-1} className="flex min-h-0 flex-1 flex-col outline-none md:overflow-y-auto">
        <ErrorBoundary key={path}>
          <Suspense fallback={<p role="status" className="p-6 text-muted">Loading…</p>}>
            {Page ? (
              <Page />
            ) : (
              <EmptyState title="Page not found" description="This address doesn’t match any page in BoardZero.">
                <Link href="/" className="font-semibold text-accent underline underline-offset-4">
                  Go to Analysis
                </Link>
              </EmptyState>
            )}
          </Suspense>
        </ErrorBoundary>
      </main>
      <MobileTabBar path={path} />
    </div>
  )
}
