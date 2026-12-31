import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes } from 'react'

const BASE =
  'inline-flex shrink-0 items-center justify-center rounded-md transition-colors disabled:cursor-not-allowed disabled:opacity-45'

const VARIANTS = {
  primary: 'bg-accent text-on-accent enabled:hover:brightness-110',
  secondary: 'bg-raised text-ink enabled:hover:bg-line',
  danger: 'bg-[#b3261e] text-white enabled:hover:brightness-110',
  ghost: 'text-muted enabled:hover:bg-raised enabled:hover:text-ink',
} as const

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANTS
  icon?: LucideIcon
}

export function Button({ variant = 'secondary', icon: Icon, className = '', children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`${BASE} ${VARIANTS[variant]} h-9 gap-2 px-3 font-semibold whitespace-nowrap ${className}`}
      {...props}
    >
      {Icon && <Icon aria-hidden size={16} />}
      {children}
    </button>
  )
}

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon
  /** Accessible name, also shown as the tooltip. */
  label: string
}

export function IconButton({ icon: Icon, label, className = '', ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`${BASE} ${VARIANTS.ghost} size-9 pointer-coarse:size-11 ${className}`}
      {...props}
    >
      <Icon aria-hidden size={18} />
    </button>
  )
}
