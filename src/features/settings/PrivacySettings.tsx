import { analyticsAvailable } from '../../analytics/analytics.ts'
import { setConsent, useConsent } from '../../analytics/consent.ts'
import { SettingRow } from '../../components/common/SettingRow.tsx'
import { Switch } from '../../components/common/Switch.tsx'

export function PrivacySettings() {
  const consent = useConsent((state) => state.consent)

  if (!analyticsAvailable) {
    return <SettingRow title="Analytics" hint="Not set up on this site. Nothing about your visit is collected.">{null}</SettingRow>
  }
  return (
    <>
      <SettingRow title="Usage analytics" hint="Helps the owner of this site see how BoardZero is used. Everything works the same without it.">
        <Switch
          label="Usage analytics"
          checked={consent === 'granted'}
          onChange={(granted) => setConsent(granted ? 'granted' : 'denied')}
        />
      </SettingRow>
      <details className="px-4 py-3">
        <summary className="font-medium">What is collected</summary>
        <div className="mt-2 max-w-prose space-y-2 text-muted">
          <p>
            Nothing is loaded or sent until you allow it. Then the analytics service PostHog receives the pages you open, the features you
            use with simple numbers such as search depth and duration, the site you came from, and your browser, operating system and type of
            device.
          </p>
          <p>
            Your games, positions, moves, names, comments and searches are never sent. Clicks, key presses and the screen are not recorded.
          </p>
          <p>
            A random ID in this browser’s storage tells visits apart. No cookies are set. As with every website, PostHog sees your IP address
            when data arrives and uses it to find the approximate region.
          </p>
          <p>Turning this off stops it at once and deletes the ID. Statistics sent before then stay with PostHog, without a name.</p>
        </div>
      </details>
    </>
  )
}
