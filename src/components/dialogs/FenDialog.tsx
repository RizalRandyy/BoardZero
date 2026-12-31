import { ClipboardPaste } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { analysisStarted } from '../../analytics/usage.ts'
import { createGame, getNode } from '../../chess/game.ts'
import { parseFen } from '../../chess/position.ts'
import { useGame } from '../../stores/game.ts'
import { Button } from '../common/Button.tsx'
import { Dialog } from '../common/Dialog.tsx'

export function FenDialog({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(() => {
    const { game, currentId } = useGame.getState()
    return getNode(game, currentId).fen
  })
  const [error, setError] = useState('')
  const id = useId()

  const change = (value: string) => {
    setText(value)
    setError('')
  }

  const paste = async () => {
    try {
      change((await navigator.clipboard.readText()).trim())
    } catch {
      setError('The browser blocked clipboard access. Paste into the field instead.')
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const result = parseFen(text)
    if (!result.ok) {
      setError(result.error)
      return
    }
    useGame.getState().open(createGame(result.fen))
    analysisStarted('fen')
    onClose()
  }

  return (
    <Dialog title="Load FEN" onClose={onClose}>
      <form onSubmit={submit}>
        <label htmlFor={id} className="mb-1.5 block font-medium">
          Position in FEN notation
        </label>
        <textarea
          id={id}
          rows={2}
          value={text}
          onChange={(event) => change(event.target.value)}
          onFocus={(event) => event.target.select()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submit(event)
          }}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={error !== ''}
          aria-describedby={`${id}-error`}
          className="w-full resize-none rounded-md border border-control bg-canvas px-3 py-2 font-mono text-base md:text-sm"
        />
        <p id={`${id}-error`} role="alert" className="min-h-5 text-danger">
          {error}
        </p>
        <div className="mt-3 flex justify-between gap-2">
          <Button icon={ClipboardPaste} onClick={paste}>
            Paste
          </Button>
          <Button type="submit" variant="primary">
            Load position
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
