interface SwitchProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

export function Switch({ label, checked, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex h-9 w-12 items-center pointer-coarse:h-11"
    >
      <span className="flex h-6 w-11 items-center rounded-full bg-control p-0.5 transition-colors group-aria-checked:bg-accent">
        <span className="size-5 rounded-full bg-canvas transition-transform group-aria-checked:translate-x-5" />
      </span>
    </button>
  )
}
