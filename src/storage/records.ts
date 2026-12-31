import { endOfLine, getNode, pathTo, positionKey, ROOT_ID, type Game, type GameNode } from '../chess/game.ts'
import { parseHeaders, resultOf, toPgn } from '../chess/pgn.ts'
import type { Score } from '../engine/score.ts'
import type { Analysis } from '../stores/engine.ts'

/** A saved game or position. The game itself is stored as PGN, which other programs can read as well. */
export interface SavedAnalysis {
  id: string
  kind: 'game' | 'position'
  name: string
  createdAt: number
  updatedAt: number
  pgn: string
  white: string
  black: string
  event: string
  date: string
  result: string
  eco: string
  opening: string
  /** Half-moves in the main line. */
  plies: number
  /** Last position of the main line, for the preview. */
  fen: string
}

const given = (value: string | undefined) => (value && !/^[?.*]+$/.test(value) ? value : '')

export function describeGame(game: Game, opening: { eco: string; name: string } | null) {
  const { headers } = game
  const line = pathTo(game, endOfLine(game, ROOT_ID))
  return {
    kind: line.length > 1 ? ('game' as const) : ('position' as const),
    pgn: toPgn(game),
    white: given(headers.White),
    black: given(headers.Black),
    event: given(headers.Event),
    date: given(headers.Date).replace(/\.\?\?/g, ''),
    result: given(resultOf(game)),
    eco: opening?.eco ?? '',
    opening: opening?.name ?? '',
    plies: line.length - 1,
    fen: line.at(-1)!.fen,
  }
}

export function defaultName(game: Game, now = new Date()): string {
  const white = given(game.headers.White)
  const black = given(game.headers.Black)
  if (white || black) return `${white || '?'} – ${black || '?'}`
  const date = now.toLocaleDateString('en', { dateStyle: 'medium' })
  return `${getNode(game, ROOT_ID).children.length > 0 ? 'Analysis' : 'Position'}, ${date}`
}

/** Checks a stored record. Returns null when it is damaged beyond use. */
export function readRecord(raw: unknown): SavedAnalysis | null {
  if (typeof raw !== 'object' || raw === null) return null
  const value = raw as Record<string, unknown>
  if (typeof value.id !== 'string' || typeof value.pgn !== 'string' || !value.pgn.trim()) return null
  const text = (key: string) => (typeof value[key] === 'string' ? value[key] : '')
  const number = (key: string) => (typeof value[key] === 'number' && Number.isFinite(value[key]) ? value[key] : 0)
  return {
    id: value.id,
    kind: value.kind === 'position' ? 'position' : 'game',
    name: text('name').trim() || 'Untitled',
    createdAt: number('createdAt'),
    updatedAt: number('updatedAt') || number('createdAt'),
    pgn: value.pgn,
    white: text('white'),
    black: text('black'),
    event: text('event'),
    date: text('date'),
    // Version 1.0.0 left this empty for games that ended on the board. Their PGN has the result.
    result: text('result') || given(parseHeaders(value.pgn).Result),
    eco: text('eco'),
    opening: text('opening'),
    plies: number('plies'),
    fen: text('fen'),
  }
}

export type SortOrder = 'newest' | 'oldest' | 'played' | 'name'
export type RecordFilter = 'all' | 'white' | 'black' | 'draw' | 'open' | 'position'

const RESULTS: Readonly<Record<string, RecordFilter>> = { '1-0': 'white', '0-1': 'black', '1/2-1/2': 'draw' }

function passes({ kind, result }: SavedAnalysis, filter: RecordFilter): boolean {
  if (filter === 'all') return true
  if (kind === 'position') return filter === 'position'
  return (RESULTS[result] ?? 'open') === filter
}

/** Lower case without accents, so "petronic" finds "Petronić". */
const simplify = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Searching a large library runs on every key press, so each entry's text is prepared once. */
const searchTexts = new WeakMap<SavedAnalysis, string>()

function searchText(record: SavedAnalysis): string {
  let text = searchTexts.get(record)
  if (text === undefined) {
    const { name, white, black, event, date, eco, opening } = record
    text = simplify([name, white, black, event, date, eco, opening].join(' '))
    searchTexts.set(record, text)
  }
  return text
}

const byName = new Intl.Collator('en', { numeric: true })

/** Records that pass the filter and contain every word of the query, sorted. */
export function selectRecords(
  records: readonly SavedAnalysis[],
  query: string,
  order: SortOrder,
  filter: RecordFilter = 'all',
): SavedAnalysis[] {
  const words = simplify(query).split(/\s+/).filter(Boolean)
  return records
    .filter((record) => passes(record, filter) && words.every((word) => searchText(record).includes(word)))
    .sort((a, b) => {
      if (order === 'name') return byName.compare(a.name, b.name)
      // PGN dates such as 2026.12.31 sort as text. Games without a date come last.
      if (order === 'played' && a.date !== b.date) return a.date < b.date ? 1 : -1
      return order === 'oldest' ? a.updatedAt - b.updatedAt : b.updatedAt - a.updatedAt
    })
}

/** Every node of the tree in an order that writing to PGN and reading it back does not change. */
export function nodesInOrder(game: Game): GameNode[] {
  const nodes: GameNode[] = []
  const open = [ROOT_ID]
  for (let id = open.pop(); id !== undefined; id = open.pop()) {
    const node = getNode(game, id)
    nodes.push(node)
    open.push(...node.children.toReversed())
  }
  return nodes
}

type StoredLine = [type: Score['type'], value: number, depth: number, pv: string]
type StoredAnalysis = [node: number, depth: number, nodes: number, speed: number, requested: number, lines: StoredLine[]]

/** Engine results for the positions of one game, tied to them by their place in the tree. */
export interface StoredEvaluations {
  id: string
  nodeCount: number
  known: StoredAnalysis[]
  review: StoredAnalysis[]
}

export interface ReviewResult {
  analysis: Analysis
  /** The depth asked for. The time limit can end a search before it gets there. */
  requested: number
}

const PV_LENGTH = 24

export function packEvaluations(
  id: string,
  game: Game,
  known: ReadonlyMap<string, Analysis>,
  review: ReadonlyMap<string, ReviewResult>,
): StoredEvaluations {
  const nodes = nodesInOrder(game)
  const pack = (index: number, { depth, nodes: count, nodesPerSecond, lines }: Analysis, requested: number): StoredAnalysis => [
    index, depth, count, nodesPerSecond, requested,
    lines.filter(Boolean).map(({ score, depth: reached, pv }) => [score.type, score.value, reached, pv.slice(0, PV_LENGTH).join(' ')]),
  ]
  const packed: StoredEvaluations = { id, nodeCount: nodes.length, known: [], review: [] }
  nodes.forEach((node, index) => {
    const key = positionKey(game, node.id)
    const analysis = known.get(key)
    const reviewed = review.get(key)
    if (analysis) packed.known.push(pack(index, analysis, 0))
    if (reviewed) packed.review.push(pack(index, reviewed.analysis, reviewed.requested))
  })
  return packed
}

/** Restores engine results. Anything that does not fit the game is left out: a wrong value is worse than none. */
export function unpackEvaluations(raw: unknown, game: Game): { known: Analysis[]; review: ReviewResult[] } {
  const stored = raw as Partial<StoredEvaluations> | undefined
  const nodes = nodesInOrder(game)
  if (stored?.nodeCount !== nodes.length) return { known: [], review: [] }

  const unpack = (entry: unknown): ReviewResult[] => {
    try {
      const [index, depth, count, nodesPerSecond, requested, storedLines] = entry as StoredAnalysis
      const node = nodes[index]!
      const lines = storedLines.map(([type, value, reached, pv]) => {
        if ((type !== 'cp' && type !== 'mate') || !Number.isFinite(value) || !/^[a-h][1-8]/.test(pv)) throw new Error('Damaged line')
        return { score: { type, value }, depth: reached, pv: pv.split(' ') }
      })
      if (lines.length === 0 || !Number.isFinite(depth)) return []
      return [{ requested, analysis: { key: positionKey(game, node.id), fen: node.fen, lines, depth, nodes: count, nodesPerSecond } }]
    } catch {
      return []
    }
  }
  const all = (entries: unknown) => (Array.isArray(entries) ? entries.flatMap(unpack) : [])
  return { known: all(stored.known).map(({ analysis }) => analysis), review: all(stored.review) }
}
