import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'

interface SectionProps {
  title: string
  aside?: ReactNode
  /** Takes the remaining height, but never less than its content needs. */
  fill?: boolean
  children: ReactNode
}

export function Section({ title, aside, fill = false, children }: SectionProps) {
  const [open, setOpen] = useState(true)
  return (
    <section
      aria-label={title}
      className={`flex flex-col border-b border-line last:border-b-0 tablet-portrait:min-w-0 tablet-portrait:flex-1 tablet-portrait:overflow-y-auto tablet-portrait:border-r tablet-portrait:border-b-0 tablet-portrait:last:border-r-0 ${
        fill && open ? 'shrink-0 md:grow' : 'shrink-0'
      }`}
    >
      <h2 className="shrink-0">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-11 w-full items-center gap-2 px-4 -outline-offset-2"
        >
          <span className="shrink-0 font-semibold">{title}</span>
          <span className="ml-auto truncate text-xs text-muted">{aside}</span>
          <ChevronDown
            aria-hidden
            size={16}
            className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      {open && children}
    </section>
  )
}
