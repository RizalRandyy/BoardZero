import { memo, useEffect, useRef, type ReactNode } from 'react'
import { nagText, readableComment } from '../../chess/annotations.ts'
import { getNode, positionKey, ROOT_ID, type Game, type GameNode } from '../../chess/game.ts'
import { moveNumberOf, turnOf } from '../../chess/position.ts'
import { formatScore } from '../../engine/score.ts'
import { CATEGORY_INFO, type Category } from '../../review/categories.ts'
import { bestAnalysis, useEngine } from '../../stores/engine.ts'
import { useGame } from '../../stores/game.ts'
import { CategoryIcon } from '../game-review/CategoryIcon.tsx'

/** The evaluation after a move, once it is known. */
function MoveScore({ positionId }: { positionId: string }) {
  const text = useEngine((state) => {
    const score = bestAnalysis(state, positionId)?.lines[0]?.score
    return score ? formatScore(score, 1) : ''
  })
  return <span className="ml-auto text-xs font-normal opacity-70">{text}</span>
}

interface MoveButtonProps {
  node: GameNode
  scoreOf?: string
  category?: Category | undefined
  className?: string
}

function MoveButton({ node, scoreOf, category, className = '' }: MoveButtonProps) {
  const current = useGame((state) => state.currentId === node.id)
  return (
    <button
      type="button"
      data-node={node.id}
      aria-current={current ? 'step' : undefined}
      onClick={() => useGame.getState().goTo(node.id)}
      className={`rounded-sm px-1.5 text-left font-medium hover:bg-raised aria-[current]:bg-accent aria-[current]:text-on-accent pointer-coarse:py-2 ${className}`}
    >
      {category && (
        <>
          <CategoryIcon category={category} className="mr-1.5 size-4 self-center" />
          <span className="sr-only">{CATEGORY_INFO[category].name} </span>
        </>
      )}
      {node.move?.san}
      {nagText(node.nags)}
      {scoreOf !== undefined && <MoveScore positionId={scoreOf} />}
    </button>
  )
}

function Comment({ text }: { text: string }) {
  const readable = readableComment(text)
  return readable ? <span className="px-1 text-muted">{readable} </span> : null
}

/** A variation as running text, with its own variations in parentheses. */
function Variation({ game, startId }: { game: Game; startId: number }) {
  const parts: ReactNode[] = []
  let next: number | undefined = startId
  let siblings: readonly number[] = []
  let needsNumber = true
  while (next !== undefined) {
    const node = getNode(game, next)
    const before = getNode(game, node.parentId ?? ROOT_ID).fen
    const white = turnOf(before) === 'w'
    parts.push(
      <span key={node.id}>
        <Comment text={node.commentBefore} />
        {(white || needsNumber || node.commentBefore) && (
          <span className="pl-1 text-muted">{`${moveNumberOf(before)}${white ? '.' : '...'}`}</span>
        )}
        <MoveButton node={node} className="px-1" />
        <Comment text={node.comment} />
        {siblings.map((id) => (
          <span key={id}>
            (<Variation game={game} startId={id} />){' '}
          </span>
        ))}
      </span>,
    )
    needsNumber = Boolean(node.comment) || siblings.length > 0
    next = node.children[0]
    siblings = node.children.slice(1)
  }
  return <>{parts}</>
}

interface MoveListProps {
  /** Review categories by node id, for the main line. */
  categories?: ReadonlyMap<number, Category> | undefined
}

/** The main line in two columns, interrupted wherever a comment or variation belongs. */
const MoveTable = memo(function MoveTable({ game, categories }: MoveListProps & { game: Game }) {
  const root = getNode(game, ROOT_ID)
  const rows: ReactNode[] = []
  let row: { number: number; white?: ReactNode; black?: ReactNode; key: number } | null = null
  const flush = () => {
    if (!row) return
    rows.push(
      <div key={row.key} className="grid grid-cols-[2.5rem_1fr_1fr] items-center py-0.5 tabular-nums">
        <span className="text-muted">{row.number}.</span>
        {row.white ?? <span className="px-1.5 text-muted">…</span>}
        {row.black}
      </div>,
    )
    row = null
  }

  let parent = root
  while (parent.children[0] !== undefined) {
    const node = getNode(game, parent.children[0])
    const white = turnOf(parent.fen) === 'w'
    row ??= { number: moveNumberOf(parent.fen), key: node.id }
    row[white ? 'white' : 'black'] = (
      <MoveButton
        node={node}
        scoreOf={positionKey(game, node.id)}
        category={categories?.get(node.id)}
        className="flex items-baseline"
      />
    )
    const variations = parent.children.slice(1)
    const comment = readableComment(node.comment)
    if (!white || comment || variations.length > 0) flush()
    if (comment || variations.length > 0) {
      rows.push(
        <div key={`notes-${node.id}`} className="my-1 border-l-2 border-line pl-2 leading-6">
          {comment && <p className="text-muted">{comment}</p>}
          {variations.map((id) => (
            <p key={id}>
              <Variation game={game} startId={id} />
            </p>
          ))}
        </div>,
      )
    }
    parent = node
  }
  flush()

  const intro = readableComment(root.comment)
  return (
    <>
      {intro && <p className="mb-2 text-muted">{intro}</p>}
      {rows.length > 0 ? rows : <p className="text-muted">No moves yet. Play one on the board or import a PGN.</p>}
    </>
  )
})

export function MoveList({ categories }: MoveListProps) {
  const game = useGame((state) => state.game)
  const currentId = useGame((state) => state.currentId)
  const list = useRef<HTMLDivElement>(null)

  // Scrolls only this list. scrollIntoView would also move the page away from the board on phones.
  useEffect(() => {
    const container = list.current
    if (!container) return
    const move = container.querySelector(`[data-node="${currentId}"]`)
    if (!move) {
      container.scrollTop = 0
      return
    }
    const box = container.getBoundingClientRect()
    const target = move.getBoundingClientRect()
    if (target.top < box.top) container.scrollTop -= box.top - target.top + 8
    else if (target.bottom > box.bottom) container.scrollTop += target.bottom - box.bottom + 8
  }, [currentId])

  return (
    <div
      ref={list}
      role="region"
      aria-label="Move list"
      // Scrollable regions must be reachable by keyboard.
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="min-h-0 overflow-y-auto px-4 pb-3 -outline-offset-2 max-md:max-h-72 md:shrink-0 md:grow md:basis-36"
    >
      <MoveTable game={game} categories={categories} />
    </div>
  )
}
