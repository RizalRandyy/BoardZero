import { useId } from 'react'

interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  /** Text shown for the current value, such as "18" or "5 s". */
  display: string
  onChange: (value: number) => void
}

export function RangeField({ label, value, min, max, display, onChange }: RangeFieldProps) {
  const id = useId()
  return (
    <div className="flex h-9 w-full max-w-64 items-center gap-3 pointer-coarse:h-11">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={display}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="min-w-0 flex-1 accent-accent"
      />
      <output htmlFor={id} className="w-10 text-right font-semibold tabular-nums">
        {display}
      </output>
    </div>
  )
}
