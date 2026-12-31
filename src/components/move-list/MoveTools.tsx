import { ArrowUpToLine, CornerUpLeft, MessageSquareText, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { MOVE_GLYPHS, readableComment } from '../../chess/annotations.ts'
import { getNode, isOnMainLine, ROOT_ID } from '../../chess/game.ts'
import { useGame } from '../../stores/game.ts'
import { IconButton } from '../common/Button.tsx'

const { deleteCurrent, promoteCurrent, returnToMainLine, setComment, toggleGlyph } = useGame.getState()

function AnnotationEditor() {
  const node = useGame((state) => getNode(state.game, state.currentId))
  const id = useId()
  const [draft, setDraft] = useState('')
  const saved = readableComment(node.comment)
  return (
    <div className="shrink-0 border-t border-line px-4 py-3">
      {node.move && (
        <div role="group" aria-label={`Rate ${node.move.san}`} className="mb-2 flex gap-1">
          {MOVE_GLYPHS.map(({ nag, symbol, name }) => (
            <button
              key={nag}
              type="button"
              aria-label={name}
              title={name}
              aria-pressed={node.nags.includes(nag)}
              onClick={() => toggleGlyph(node.id, nag)}
              className="h-8 flex-1 rounded-md bg-raised font-bold hover:bg-line aria-pressed:bg-accent aria-pressed:text-on-accent pointer-coarse:h-11"
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
      <label htmlFor={id} className="mb-1 block font-medium">
        {node.move ? `Comment on ${node.move.san}` : 'Introduction'}
      </label>
      <textarea
        id={id}
        rows={2}
        // The draft keeps spaces that saving removes. Undo or another move makes it outdated.
        value={readableComment(draft) === saved ? draft : saved}
        onChange={(event) => {
          setDraft(event.target.value)
          setComment(node.id, event.target.value)
        }}
        className="w-full resize-none rounded-md border border-control bg-canvas px-2.5 py-1.5 text-base md:text-sm"
      />
    </div>
  )
}

/** Actions for the move on the board. */
export function MoveTools() {
  const [editing, setEditing] = useState(false)
  const atStart = useGame((state) => state.currentId === ROOT_ID)
  const onMainLine = useGame((state) => isOnMainLine(state.game, state.currentId))

  return (
    <>
      {editing && <AnnotationEditor />}
      <div role="toolbar" aria-label="Move actions" className="flex shrink-0 gap-1 border-t border-line px-3 py-1">
        <IconButton
          icon={MessageSquareText}
          label="Comment and rate"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
          className="aria-expanded:bg-raised aria-expanded:text-ink"
        />
        <IconButton icon={CornerUpLeft} label="Return to main line" disabled={onMainLine} onClick={returnToMainLine} />
        <IconButton icon={ArrowUpToLine} label="Make main line" disabled={onMainLine} onClick={promoteCurrent} />
        <IconButton
          icon={Trash2}
          label="Delete from this move"
          disabled={atStart}
          onClick={deleteCurrent}
          className="ml-auto"
        />
      </div>
    </>
  )
}
