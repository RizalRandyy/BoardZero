import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconButton } from './Button.tsx'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Modal dialog. Mount it to open; the native element handles focus, Escape and the backdrop. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // A file input's own "cancel" event bubbles up to here.
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(36rem,calc(100vw-1.5rem))] overflow-y-auto rounded-lg border border-line bg-surface text-ink backdrop:bg-black/60"
    >
      <div className="flex items-center justify-between py-2 pr-2 pl-5">
        <h2 id={titleId} className="text-lg font-bold">
          {title}
        </h2>
        <IconButton icon={X} label="Close" onClick={onClose} />
      </div>
      <div className="px-5 pb-5">{children}</div>
    </dialog>
  )
}
