import { DEFAULT_POSITION, type Move } from 'chess.js'

export const ROOT_ID = 0

export interface PlayedMove {
  san: string
  from: string
  to: string
  uci: string
}

export interface GameNode {
  id: number
  parentId: number | null
  /** The first child continues the line; the others are variations. */
  children: readonly number[]
  /** Position after the move. */
  fen: string
  /** Null only for the root. */
  move: PlayedMove | null
  comment: string
  /** Comment placed before the move, used at the start of a variation. */
  commentBefore: string
  /** Numeric annotation glyphs, such as 1 for "!". */
  nags: readonly number[]
}

/** An immutable game tree: edits return a new game, which keeps undo simple and safe. */
export interface Game {
  headers: Readonly<Record<string, string>>
  nodes: Readonly<Record<number, GameNode>>
  nextId: number
}

export function createNode(id: number, parentId: number | null, fen: string, move: PlayedMove | null): GameNode {
  return { id, parentId, children: [], fen, move, comment: '', commentBefore: '', nags: [] }
}

export function createGame(fen: string = DEFAULT_POSITION, headers: Record<string, string> = {}): Game {
  return { headers, nodes: { [ROOT_ID]: createNode(ROOT_ID, null, fen, null) }, nextId: ROOT_ID + 1 }
}

export function getNode(game: Game, id: number): GameNode {
  const node = game.nodes[id]
  if (!node) throw new Error(`Unknown game node ${id}`)
  return node
}

export function toPlayedMove(move: Move): PlayedMove {
  return { san: move.san, from: move.from, to: move.to, uci: move.from + move.to + (move.promotion ?? '') }
}

export function findChild(game: Game, parentId: number, uci: string): GameNode | undefined {
  return getNode(game, parentId)
    .children.map((id) => getNode(game, id))
    .find((child) => child.move?.uci === uci)
}

/** Adds a move after `parentId`. When the parent already has a continuation, this starts a variation. */
export function addMove(game: Game, parentId: number, move: Move): { game: Game; id: number } {
  const parent = getNode(game, parentId)
  const id = game.nextId
  return {
    id,
    game: {
      ...game,
      nextId: id + 1,
      nodes: {
        ...game.nodes,
        [parentId]: { ...parent, children: [...parent.children, id] },
        [id]: createNode(id, parentId, move.after, toPlayedMove(move)),
      },
    },
  }
}

/** Nodes from the root to `id`, both included. */
export function pathTo(game: Game, id: number): GameNode[] {
  const path: GameNode[] = []
  for (let next: number | null = id; next !== null; ) {
    const node = getNode(game, next)
    path.push(node)
    next = node.parentId
  }
  return path.reverse()
}

/** Follows first children from `id` to the end of its line. */
export function endOfLine(game: Game, id: number): number {
  let node = getNode(game, id)
  while (node.children[0] !== undefined) node = getNode(game, node.children[0])
  return node.id
}

export function isOnMainLine(game: Game, id: number): boolean {
  return pathTo(game, id).every((node) => node.parentId === null || getNode(game, node.parentId).children[0] === node.id)
}

/** The last move the line leading to `id` shares with the main line. */
export function mainLineAncestor(game: Game, id: number): number {
  let result = ROOT_ID
  for (const node of pathTo(game, id).slice(1)) {
    if (getNode(game, result).children[0] !== node.id) break
    result = node.id
  }
  return result
}

/** Makes the line leading to `id` the main line. The previous main line stays as a variation. */
export function promoteToMainLine(game: Game, id: number): Game {
  const nodes = { ...game.nodes }
  for (const node of pathTo(game, id)) {
    if (node.parentId === null) continue
    const parent = nodes[node.parentId]!
    if (parent.children[0] === node.id) continue
    nodes[parent.id] = { ...parent, children: [node.id, ...parent.children.filter((child) => child !== node.id)] }
  }
  return { ...game, nodes }
}

/** Removes a move together with everything that follows it. */
export function deleteFrom(game: Game, id: number): Game {
  const { parentId } = getNode(game, id)
  if (parentId === null) return game
  const nodes = { ...game.nodes }
  const parent = nodes[parentId]!
  nodes[parentId] = { ...parent, children: parent.children.filter((child) => child !== id) }
  const doomed = [id]
  for (let next = doomed.pop(); next !== undefined; next = doomed.pop()) {
    doomed.push(...nodes[next]!.children)
    delete nodes[next]
  }
  return { ...game, nodes }
}

export function updateNode(game: Game, id: number, patch: Partial<Pick<GameNode, 'comment' | 'nags'>>): Game {
  return { ...game, nodes: { ...game.nodes, [id]: { ...getNode(game, id), ...patch } } }
}

const keyCache = new WeakMap<Game, Map<number, string>>()

/** Identifies a position together with the moves that led to it, which matters for repetitions. */
export function positionKey(game: Game, id: number): string {
  let keys = keyCache.get(game)
  if (!keys) keyCache.set(game, (keys = new Map()))
  const known = keys.get(id)
  if (known !== undefined) return known
  const { parentId, fen, move } = getNode(game, id)
  const key = parentId === null ? `${fen}|` : `${positionKey(game, parentId)} ${move!.uci}`
  keys.set(id, key)
  return key
}
