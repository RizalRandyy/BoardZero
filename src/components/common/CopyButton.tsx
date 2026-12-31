import { Check, Copy, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from './Button.tsx'

const VIEWS = {
  idle: { icon: Copy, text: null },
  done: { icon: Check, text: 'Copied' },
  failed: { icon: TriangleAlert, text: 'Copy blocked' },
} as const

export function CopyButton({ subject, getText, onCopied }: { subject: string; getText: () => string; onCopied?: () => void }) {
  const [status, setStatus] = useState<keyof typeof VIEWS>('idle')

  useEffect(() => {
    if (status === 'idle') return
    const timer = setTimeout(() => setStatus('idle'), 2000)
    return () => clearTimeout(timer)
  }, [status])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText())
      setStatus('done')
      onCopied?.()
    } catch {
      setStatus('failed')
    }
  }

  return (
    <Button icon={VIEWS[status].icon} onClick={copy} className="tablet-portrait:px-2">
      <span aria-live="polite">
        {VIEWS[status].text ?? (
          <>
            <span className="tablet-portrait:sr-only">Copy </span>
            {subject}
          </>
        )}
      </span>
    </Button>
  )
}
