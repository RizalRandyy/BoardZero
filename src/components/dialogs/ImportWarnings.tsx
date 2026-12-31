import { X } from 'lucide-react'
import { IconButton } from '../common/Button.tsx'

export function ImportWarnings({ warnings, onDismiss }: { warnings: readonly string[]; onDismiss: () => void }) {
  if (warnings.length === 0) return null
  return (
    <div role="status" className="flex items-start gap-3 rounded-lg border border-line bg-surface py-1 pr-1 pl-4">
      <div className="flex-1 py-1.5">
        <p className="font-semibold">Game imported, with parts left out</p>
        {warnings.slice(0, 3).map((warning) => (
          <p key={warning} className="text-muted">
            {warning}
          </p>
        ))}
        {warnings.length > 3 && <p className="text-muted">And {warnings.length - 3} more.</p>}
      </div>
      <IconButton icon={X} label="Dismiss" onClick={onDismiss} />
    </div>
  )
}
