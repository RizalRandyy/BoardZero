import { lazy, Suspense } from 'react'

// The list of openings is large and only a convenience here: the page never waits for it or fails with it.
const OpeningLabel = lazy(() => import('./OpeningLabel.tsx').catch(() => ({ default: () => null })))

export function LazyOpeningLabel() {
  return (
    <Suspense fallback={null}>
      <OpeningLabel />
    </Suspense>
  )
}
