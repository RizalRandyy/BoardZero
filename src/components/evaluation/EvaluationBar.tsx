import { formatScore, whiteShare } from '../../engine/score.ts'
import { useCurrentPosition } from '../../hooks/useCurrentPosition.ts'
import { bestAnalysis, useEngine } from '../../stores/engine.ts'
import { usePreferences } from '../../stores/preferences.ts'

const RESULT_SHARE = { '1-0': 1, '0-1': 0, '1/2-1/2': 0.5 } as const

export function EvaluationBar() {
  const orientation = usePreferences((state) => state.orientation)
  const { target, status } = useCurrentPosition()
  const own = useEngine((state) => bestAnalysis(state, target.key)?.lines[0]?.score)
  // While the first result is on its way, hold the previous height instead of jumping to the middle.
  const held = useEngine((state) => (state.status === 'searching' ? state.lastScore : null))

  let share: number | null = null
  let text = ''
  let label = 'No evaluation yet'
  if (status.result) {
    share = RESULT_SHARE[status.result]
    text = status.result === '1/2-1/2' ? '½' : '1'
    label = status.text
  } else if (own) {
    share = whiteShare(own)
    text = formatScore(own, Math.abs(own.value) >= 1000 ? 0 : 1).replace(/^[+−]/, '')
    label = `Evaluation ${formatScore(own)}, ${own.value === 0 ? 'equal' : own.value > 0 ? 'White is better' : 'Black is better'}`
  } else if (held) {
    share = whiteShare(held)
    label = 'Calculating evaluation'
  }

  if (share === null) {
    // An even split would read as a real 0.00.
    return (
      <div
        role="img"
        aria-label={label}
        className="h-full rounded-sm border border-line bg-[repeating-linear-gradient(135deg,var(--bz-raised)_0_6px,var(--bz-surface)_6px_12px)]"
      />
    )
  }

  const whiteAtBottom = orientation === 'white'
  const whiteLeads = share >= 0.5
  return (
    <div
      role="img"
      aria-label={label}
      data-white-share={share.toFixed(3)}
      className="relative h-full overflow-hidden rounded-sm bg-eval-black ring-1 ring-line"
    >
      <div
        className={`absolute inset-x-0 h-full bg-eval-white transition-transform duration-500 ease-out ${whiteAtBottom ? 'bottom-0' : 'top-0'}`}
        style={{ transform: `translateY(${(whiteAtBottom ? 1 : -1) * (1 - share) * 100}%)` }}
      />
      <span className="absolute inset-x-0 top-1/2 h-px bg-accent" />
      <span
        className={`absolute inset-x-0 text-center text-[0.625rem] font-bold tracking-tighter tabular-nums ${
          whiteLeads === whiteAtBottom ? 'bottom-1' : 'top-1'
        } ${whiteLeads ? 'text-[#18201b]' : 'text-white'}`}
      >
        {text}
      </span>
    </div>
  )
}
