import { FolderOpen } from 'lucide-react'
import { useId, useRef, useState, type ReactNode } from 'react'
import { Button } from '../common/Button.tsx'

const MAX_FILE_BYTES = 100 * 1024 * 1024

interface PgnSourceProps {
  submitLabel: string
  error: string
  onError: (message: string) => void
  onText: (text: string) => void
  children?: ReactNode
}

/** Takes PGN text by pasting, choosing a file or dropping one. */
export function PgnSource({ submitLabel, error, onError, onText, children }: PgnSourceProps) {
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const id = useId()

  const readFile = async (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      onError('This file is larger than 100 MB. Split it into smaller files first.')
      return
    }
    try {
      onText(await file.text())
    } catch {
      onError('This file could not be read.')
    }
  }

  return (
    <div
      data-testid="pgn-source"
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={(event) => {
        const file = event.dataTransfer.files[0]
        setDragging(false)
        if (!file) return
        event.preventDefault()
        void readFile(file)
      }}
    >
      <label htmlFor={id} className="mb-1.5 block font-medium">
        Paste one or more games
      </label>
      <textarea
        id={id}
        rows={9}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          onError('')
        }}
        spellCheck={false}
        placeholder="1. e4 e5 2. Nf3 Nc6 …"
        className={`w-full resize-y rounded-md border bg-canvas px-3 py-2 font-mono text-base md:text-sm ${
          dragging ? 'border-accent outline-2 outline-accent' : 'border-control'
        }`}
      />
      <p role="alert" className="min-h-5 text-danger">
        {error}
      </p>
      {children}
      <div className="mt-3 flex items-center justify-between gap-2">
        <input
          ref={fileInput}
          type="file"
          accept=".pgn,.txt,application/x-chess-pgn"
          aria-label="PGN file"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            // Clearing the value lets the same file be chosen again after an error.
            event.target.value = ''
            if (file) void readFile(file)
          }}
        />
        <Button icon={FolderOpen} onClick={() => fileInput.current?.click()}>
          Open file
        </Button>
        <span className="mr-auto text-xs text-muted pointer-coarse:hidden">or drop it here</span>
        <Button variant="primary" disabled={text.trim() === ''} onClick={() => onText(text)}>
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
