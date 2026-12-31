import { Link } from '../../app/router.tsx'
import { analyticsAvailable } from '../../analytics/analytics.ts'
import { setConsent, useConsent } from '../../analytics/consent.ts'
import { Button } from '../common/Button.tsx'

/** Asks once. It takes its own row instead of covering the board, and nothing waits for an answer. */
export function ConsentNotice() {
  const consent = useConsent((state) => state.consent)
  if (!analyticsAvailable || consent !== 'unset') return null
  return (
    <section
      aria-label="Analytics consent"
      className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-raised px-3 py-2 md:px-4"
    >
      <p className="min-w-0 flex-1 basis-72">
        May BoardZero count visits and used features with PostHog? Your games, positions and texts are never sent.{' '}
        <Link href="/settings#privacy" className="text-accent underline underline-offset-4">
          Details
        </Link>
      </p>
      <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
        <Button className="border border-control" onClick={() => setConsent('denied')}>
          Reject analytics
        </Button>
        <Button className="border border-control" onClick={() => setConsent('granted')}>
          Accept analytics
        </Button>
      </div>
    </section>
  )
}
