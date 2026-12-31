import { createElement, useEffect, type ReactNode } from 'react'
import { track } from '../../analytics/analytics.ts'
import { onNavigate } from '../../app/router.tsx'
import { EngineSettingsFields } from '../../components/analysis/EngineSettingsFields.tsx'
import { SegmentedControl } from '../../components/common/SegmentedControl.tsx'
import { SettingRow } from '../../components/common/SettingRow.tsx'
import { Switch } from '../../components/common/Switch.tsx'
import { BOARD_THEMES, PIECE_SETS, usePreferences, type Preferences } from '../../stores/preferences.ts'
import { PrivacySettings } from './PrivacySettings.tsx'
import { StorageSettings } from './StorageSettings.tsx'

const EXTERNAL_LINK = 'font-medium text-accent underline underline-offset-4'

function Group({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-4">
      <h2 className="mb-2 text-base font-semibold">{title}</h2>
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">{children}</div>
    </section>
  )
}

const BOARD_THEME_NAMES: Record<Preferences['boardTheme'], string> = {
  sage: 'Sage',
  teal: 'Teal',
  ocean: 'Ocean',
  slate: 'Slate',
  graphite: 'Graphite',
  plum: 'Plum',
  rose: 'Rose',
  walnut: 'Walnut',
}

const PIECE_SET_NAMES: Record<Preferences['pieceSet'], string> = {
  classic: 'Classic',
  merida: 'Merida',
  celtic: 'Celtic',
  spatial: 'Spatial',
  rhosgfx: 'Terracotta',
}

const boardPicture = (theme: Preferences['boardTheme']) => (
  <span
    aria-hidden
    data-board={theme}
    className="mb-1.5 block aspect-square rounded-xs bg-[conic-gradient(var(--board-dark)_25%,var(--board-light)_0_50%,var(--board-dark)_0_75%,var(--board-light)_0)] bg-size-[50%_50%]"
  />
)

const piecePicture = (set: Preferences['pieceSet']) => (
  <span aria-hidden data-pieces={set} className="cg-wrap piece-sample mb-1.5 rounded-xs">
    {createElement('piece', { class: 'knight white' })}
    {createElement('piece', { class: 'queen black' })}
  </span>
)

interface PicturePickerProps<T extends string> {
  label: string
  names: Readonly<Record<T, string>>
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  className: string
  picture: (option: T) => ReactNode
}

/** A choice between options that are easier to recognize by a picture than by name. */
function PicturePicker<T extends string>({ label, names, options, value, onChange, className, picture }: PicturePickerProps<T>) {
  return (
    <div className="px-4 py-3">
      <p className="mb-2 font-medium">{label}</p>
      <div role="radiogroup" aria-label={label} className={`grid gap-2 ${className}`}>
        {options.map((option) => (
          <label
            key={option}
            className="rounded-md p-1.5 text-center text-xs font-medium text-muted transition-colors hover:text-ink has-checked:bg-raised has-checked:text-ink has-checked:ring-2 has-checked:ring-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={label}
              className="sr-only"
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {picture(option)}
            {names[option]}
          </label>
        ))}
      </div>
    </div>
  )
}

export default function SettingsPage() {
  const preferences = usePreferences()
  const { update } = preferences

  const changeBoard = (patch: Partial<Preferences>) => {
    update(patch)
    for (const [name, value] of Object.entries(patch)) track('board_settings_changed', { setting_name: name, setting_value: String(value) })
  }

  // The address can point to a section, which only exists once this page has loaded.
  useEffect(() => {
    const showSection = () => {
      const { hash } = window.location
      if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    }
    showSection()
    return onNavigate(showSection)
  }, [])

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 md:px-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-muted">Changes apply right away and are kept in this browser.</p>

      <Group title="Appearance">
        <SettingRow title="Theme">
          <SegmentedControl
            label="Theme"
            value={preferences.theme}
            options={[
              { value: 'dark', label: 'Dark' },
              { value: 'light', label: 'Light' },
            ]}
            onChange={(theme) => {
              update({ theme })
              track('theme_changed', { theme_name: theme })
            }}
          />
        </SettingRow>
        <SettingRow title="Density" hint="Compact fits more on screen when you use a mouse.">
          <SegmentedControl
            label="Density"
            value={preferences.density}
            options={[
              { value: 'comfortable', label: 'Comfortable' },
              { value: 'compact', label: 'Compact' },
            ]}
            onChange={(density) => update({ density })}
          />
        </SettingRow>
        <SettingRow title="Animations" hint="Always off if your device asks for reduced motion.">
          <Switch
            label="Animations"
            checked={preferences.animations}
            onChange={(animations) => update({ animations })}
          />
        </SettingRow>
      </Group>

      <Group title="Sound">
        <SettingRow title="Move sounds" hint="Moves, captures, checks and checkmate each sound different.">
          <Switch label="Move sounds" checked={preferences.sounds} onChange={(sounds) => update({ sounds })} />
        </SettingRow>
      </Group>

      <Group title="Board">
        <PicturePicker
          label="Board theme"
          names={BOARD_THEME_NAMES}
          options={BOARD_THEMES}
          value={preferences.boardTheme}
          onChange={(boardTheme) => changeBoard({ boardTheme })}
          className="grid-cols-4 sm:grid-cols-8"
          picture={boardPicture}
        />
        <PicturePicker
          label="Piece set"
          names={PIECE_SET_NAMES}
          options={PIECE_SETS}
          value={preferences.pieceSet}
          onChange={(pieceSet) => changeBoard({ pieceSet })}
          className="grid-cols-3 sm:grid-cols-5"
          picture={piecePicture}
        />
        <SettingRow title="Orientation" hint="Which side sits at the bottom of the board.">
          <SegmentedControl
            label="Orientation"
            value={preferences.orientation}
            options={[
              { value: 'white', label: 'White' },
              { value: 'black', label: 'Black' },
            ]}
            onChange={(orientation) => changeBoard({ orientation })}
          />
        </SettingRow>
        <SettingRow title="Coordinates" hint="Show rank numbers and file letters.">
          <Switch
            label="Coordinates"
            checked={preferences.coordinates}
            onChange={(coordinates) => changeBoard({ coordinates })}
          />
        </SettingRow>
        <SettingRow title="Legal moves" hint="Mark where the selected piece can go.">
          <Switch
            label="Legal moves"
            checked={preferences.legalMoves}
            onChange={(legalMoves) => changeBoard({ legalMoves })}
          />
        </SettingRow>
        <SettingRow title="Last move" hint="Highlight the squares of the most recent move.">
          <Switch label="Last move" checked={preferences.lastMove} onChange={(lastMove) => changeBoard({ lastMove })} />
        </SettingRow>
      </Group>

      <Group title="Engine">
        <EngineSettingsFields />
      </Group>

      <Group title="Data">
        <StorageSettings />
      </Group>

      <Group title="Privacy" id="privacy">
        <PrivacySettings />
      </Group>

      <Group title="About">
        <SettingRow title="Source code" hint="The code of the version you are using.">
          <a className={EXTERNAL_LINK} href={SOURCE_URL} target="_blank" rel="noreferrer">
            View source code
          </a>
        </SettingRow>
        <SettingRow title="License" hint="BoardZero is free software under the GNU GPL, version 3 or later.">
          <a className={EXTERNAL_LINK} href="/licenses/GPL-3.0.txt" target="_blank" rel="noreferrer">
            Read the license
          </a>
        </SettingRow>
        <SettingRow title="Third-party software" hint="Stockfish, Chessground, chess.js, piece artwork, fonts and other components.">
          <a className={EXTERNAL_LINK} href="/licenses/NOTICE.txt" target="_blank" rel="noreferrer">
            View notices
          </a>
        </SettingRow>
      </Group>
    </div>
  )
}
