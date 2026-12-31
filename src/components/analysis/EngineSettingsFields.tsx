import { ENGINE_LIMITS, usePreferences } from '../../stores/preferences.ts'
import { RangeField } from '../common/RangeField.tsx'
import { SegmentedControl } from '../common/SegmentedControl.tsx'
import { SettingRow } from '../common/SettingRow.tsx'
import { Switch } from '../common/Switch.tsx'

const LIMIT_NAMES = { depth: 'Depth', time: 'Time', infinite: 'Never' } as const

/** Used both in Settings and inside the engine panel. */
export function EngineSettingsFields() {
  const preferences = usePreferences()
  const { update, engineLimit } = preferences

  return (
    <>
      <SettingRow title="Automatic analysis" hint="Analyze each position as soon as you reach it.">
        <Switch
          label="Automatic analysis"
          checked={preferences.engineAuto}
          onChange={(engineAuto) => update({ engineAuto })}
        />
      </SettingRow>
      <SettingRow title="Engine lines" hint="How many of the best moves to compare. More lines take longer.">
        <RangeField
          label="Engine lines"
          value={preferences.engineLines}
          min={1}
          max={5}
          display={String(preferences.engineLines)}
          onChange={(engineLines) => update({ engineLines })}
        />
      </SettingRow>
      <SettingRow title="Stop at" hint="“Never” keeps searching until you stop it or change the position.">
        <SegmentedControl
          label="Stop at"
          value={engineLimit}
          options={ENGINE_LIMITS.map((value) => ({ value, label: LIMIT_NAMES[value] }))}
          onChange={(limit) => update({ engineLimit: limit })}
        />
      </SettingRow>
      {engineLimit === 'depth' && (
        <SettingRow title="Depth" hint="Half-moves to look ahead. Each step takes noticeably longer.">
          <RangeField
            label="Depth"
            value={preferences.engineDepth}
            min={8}
            max={30}
            display={String(preferences.engineDepth)}
            onChange={(engineDepth) => update({ engineDepth })}
          />
        </SettingRow>
      )}
      {engineLimit === 'time' && (
        <SettingRow title="Time per position">
          <RangeField
            label="Time per position"
            value={preferences.engineSeconds}
            min={1}
            max={60}
            display={`${preferences.engineSeconds} s`}
            onChange={(engineSeconds) => update({ engineSeconds })}
          />
        </SettingRow>
      )}
      <SettingRow title="Best move arrow" hint="Draw the engine’s first choice on the board.">
        <Switch
          label="Best move arrow"
          checked={preferences.bestMoveArrow}
          onChange={(bestMoveArrow) => update({ bestMoveArrow })}
        />
      </SettingRow>
    </>
  )
}
