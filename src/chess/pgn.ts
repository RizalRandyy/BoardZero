import { Chess, DEFAULT_POSITION } from 'chess.js'
import { createNode, getNode, pathTo, endOfLine, ROOT_ID, toPlayedMove, type Game, type GameNode } from './game.ts'
import { moveNumberOf, parseFen, positionStatus, turnOf } from './position.ts'

const TAG_LINE = /^[ \t]*\[\s*(\w+)\s+"((?:\\.|[^"\\\r\n])*)"\s*\]/gm
const RESULTS = ['1-0', '0-1', '1/2-1/2', '*']
const SUFFIX_NAGS: Record<string, number> = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 }

export class PgnError extends Error {
  override name = 'PgnError'
}

export interface ParsedPgn {
  game: Game
  /** Parts that had to be left out, in words the user can act on. */
  warnings: string[]
}

/**
 * Splits a PGN file into single games without validating any moves, so that even very large
 * files open quickly. A game starts at the first tag line that follows move text.
 */
export function splitPgn(source: string): string[] {
  const text = source.replace(/^\uFEFF/, '')
  const starts = [0]
  let previousEnd = 0
  for (const tag of text.matchAll(TAG_LINE)) {
    if (/\S/.test(text.slice(previousEnd, tag.index))) starts.push(tag.index)
    previousEnd = tag.index + tag[0].length
  }
  return starts.map((start, index) => text.slice(start, starts[index + 1]).trim()).filter(Boolean)
}

export function parseHeaders(pgn: string): Record<string, string> {
  const headers: Record<string, string> = {}
  let end = 0
  for (const tag of pgn.matchAll(TAG_LINE)) {
    if (/\S/.test(pgn.slice(end, tag.index))) break
    headers[tag[1]!] = tag[2]!.replace(/\\(.)/g, '$1')
    end = tag.index + tag[0].length
  }
  return headers
}

function moveTextOf(pgn: string): string {
  let end = 0
  for (const tag of pgn.matchAll(TAG_LINE)) {
    if (/\S/.test(pgn.slice(end, tag.index))) break
    end = tag.index + tag[0].length
  }
  return pgn.slice(end)
}

// Comment, rest-of-line comment, escaped line, parenthesis, NAG, result, move number, or a move.
const TOKEN =
  /\{([^}]*)(\}|$)|;([^\n]*)|^%[^\n]*|([()])|\$(\d+)|(1-0|0-1|1\/2-1\/2|\*)(?=[\s(){;]|$)|\d+\s*\.+|\d+(?=\s|$)|([^\s(){};$!?.]+)|([!?]+)|\./gm

interface MutableNode extends GameNode {
  children: number[]
  nags: number[]
}

const cleanComment = (text: string) => text.replace(/\s+/g, ' ').trim()
const join = (a: string, b: string) => (a && b ? `${a} ${b}` : a || b)

/** Parses a single game. Throws PgnError when the main line cannot be read. */
export function parsePgn(pgn: string): ParsedPgn {
  const headers = parseHeaders(pgn)
  const warnings: string[] = []

  const variant = headers.Variant?.toLowerCase()
  if (variant && !['standard', 'chess', 'from position'].includes(variant)) {
    throw new PgnError(`This is a ${headers.Variant} game. Only standard chess is supported.`)
  }

  let startFen = DEFAULT_POSITION
  if (headers.FEN) {
    const result = parseFen(headers.FEN)
    if (!result.ok) throw new PgnError(`The starting position can’t be used. ${result.error}`)
    startFen = result.fen
  }

  const nodes: Record<number, MutableNode> = {}
  let nextId = ROOT_ID
  const add = (parent: MutableNode | null, fen: string, move: GameNode['move']): MutableNode => {
    const node: MutableNode = { ...createNode(nextId++, parent?.id ?? null, fen, move), children: [], nags: [] }
    nodes[node.id] = node
    parent?.children.push(node.id)
    return node
  }

  const chess = new Chess(startFen)
  let current = add(null, startFen, null)
  let pendingComment = ''
  /** True from "(" until the variation's first move, when comments belong before that move. */
  let atVariationStart = false
  /** Depth of a variation being skipped because one of its moves was unreadable. */
  let skipDepth = 0
  const stack: MutableNode[] = []
  let finished = false

  const describe = (san: string) => {
    const dots = turnOf(current.fen) === 'w' ? '.' : '...'
    return `${moveNumberOf(current.fen)}${dots} ${san}`
  }

  for (const token of moveTextOf(pgn).matchAll(TOKEN)) {
    const [text, brace, braceEnd, lineComment, paren, nag, result, san, suffix] = token

    if (finished) {
      if (brace === undefined && lineComment === undefined) {
        warnings.push('Text after the game result was ignored.')
        break
      }
    }

    if (skipDepth > 0) {
      if (paren === '(') skipDepth++
      else if (paren === ')') skipDepth--
      continue
    }

    if (brace !== undefined || lineComment !== undefined) {
      if (brace !== undefined && braceEnd === '') throw new PgnError('A comment is missing its closing brace “}”.')
      const comment = cleanComment(brace ?? lineComment ?? '')
      if (atVariationStart) pendingComment = join(pendingComment, comment)
      else current.comment = join(current.comment, comment)
    } else if (paren === '(') {
      const parent = current.parentId === null ? undefined : nodes[current.parentId]
      if (!parent || atVariationStart) {
        warnings.push('A variation without a move to replace was left out.')
        skipDepth = 1
        continue
      }
      stack.push(current)
      current = parent
      chess.load(current.fen, { skipValidation: true })
      atVariationStart = true
    } else if (paren === ')') {
      const resume = stack.pop()
      if (!resume) throw new PgnError('There is a closing parenthesis “)” without an opening one.')
      current = resume
      chess.load(current.fen, { skipValidation: true })
      atVariationStart = false
      pendingComment = ''
    } else if (nag !== undefined || suffix !== undefined) {
      const value = nag === undefined ? SUFFIX_NAGS[suffix!] : Number(nag)
      if (value !== undefined && current.move && !atVariationStart && !current.nags.includes(value)) {
        current.nags.push(value)
      }
    } else if (result !== undefined) {
      if (stack.length > 0) continue
      finished = true
      // The tag wins when both are present; many files leave it as "*" or out entirely.
      if (!headers.Result || headers.Result === '*') headers.Result = result
    } else if (san !== undefined) {
      // "e.p." is tokenized as "e" and "p"; neither is ever a move on its own.
      if (san === 'e' || san === 'p') continue
      try {
        const move = chess.move(/^0-0/.test(san) ? san.replaceAll('0', 'O') : san)
        // chess.js accepts null moves, which have no meaning on this board or for the engine.
        if (move.from === move.to) throw new Error('null move')
        const uci = toPlayedMove(move).uci
        const existing = current.children.map((id) => nodes[id]!).find((child) => child.move?.uci === uci)
        current = existing ?? add(current, move.after, toPlayedMove(move))
        if (pendingComment) current.commentBefore = join(current.commentBefore, pendingComment)
        pendingComment = ''
        atVariationStart = false
      } catch {
        if (stack.length === 0) {
          throw new PgnError(`Can’t read this game: ${describe(san)} is not a legal move in that position.`)
        }
        warnings.push(`A variation was cut short at ${describe(san)}, which is not a legal move.`)
        // Behave as if the variation had closed here, then skip to its real end.
        current = stack.pop()!
        chess.load(current.fen, { skipValidation: true })
        atVariationStart = false
        pendingComment = ''
        skipDepth = 1
      }
    } else if (text === '') {
      break
    }
  }

  if (stack.length > 0 || skipDepth > 0) warnings.push('A variation was missing its closing parenthesis.')
  if (Object.keys(nodes).length === 1 && Object.keys(headers).length === 0 && !nodes[ROOT_ID]!.comment) {
    throw new PgnError('No chess game was found in this text.')
  }
  return { game: { headers, nodes, nextId }, warnings: [...new Set(warnings)] }
}

const ROSTER: readonly (readonly [string, string])[] = [
  ['Event', '?'],
  ['Site', '?'],
  ['Date', '????.??.??'],
  ['Round', '?'],
  ['White', '?'],
  ['Black', '?'],
]

/** The result given for the game, or else the one its final position decides. "*" when there is none. */
export function resultOf(game: Game): string {
  const result = game.headers.Result
  if (result && result !== '*' && RESULTS.includes(result)) return result
  const line = pathTo(game, endOfLine(game, ROOT_ID)).map((node) => node.fen)
  return positionStatus(line).result ?? '*'
}

export interface PgnExtras {
  headers?: Readonly<Record<string, string>>
  /** More glyphs and text for a move, written after its own. */
  annotate?: (node: GameNode) => { nags: readonly number[]; comment: string }
}

/** Writes the whole tree, including comments, annotations and variations. */
export function toPgn(game: Game, extras: PgnExtras = {}): string {
  const root = getNode(game, ROOT_ID)
  const result = resultOf(game)
  const { Result: _result, SetUp: _setUp, FEN: _fen, ...headers } = { ...game.headers, ...extras.headers }

  const tags: [string, string][] = ROSTER.map(([name, fallback]) => [name, headers[name] ?? fallback])
  tags.push(['Result', result])
  if (root.fen !== DEFAULT_POSITION) tags.push(['SetUp', '1'], ['FEN', root.fen])
  const written = new Set(tags.map(([name]) => name))
  tags.push(...Object.entries(headers).filter(([name]) => !written.has(name)))

  const words: string[] = []
  const comment = (text: string) => {
    if (text) words.push(...`{ ${text.replaceAll('}', ')')} }`.split(' '))
  }
  /** Writes `id` and what follows. Returns nothing; recursion only descends into variations. */
  const writeLine = (id: number, siblings: readonly number[]) => {
    let needsNumber = true
    let next: number | undefined = id
    let variations = siblings
    while (next !== undefined) {
      const node = getNode(game, next)
      const before = getNode(game, node.parentId!).fen
      if (node.commentBefore) {
        comment(node.commentBefore)
        needsNumber = true
      }
      const white = turnOf(before) === 'w'
      if (white) words.push(`${moveNumberOf(before)}.`)
      else if (needsNumber) words.push(`${moveNumberOf(before)}...`)
      const extra = extras.annotate?.(node)
      const text = join(node.comment, extra?.comment ?? '')
      words.push(node.move!.san, ...[...node.nags, ...(extra?.nags ?? [])].map((nag) => `$${nag}`))
      comment(text)
      needsNumber = Boolean(text) || variations.length > 0
      for (const variation of variations) {
        const first = words.length
        writeLine(variation, [])
        words[first] = `(${words[first]}`
        words[words.length - 1] += ')'
      }
      next = node.children[0]
      variations = node.children.slice(1)
    }
  }
  comment(root.comment)
  if (root.children[0] !== undefined) writeLine(root.children[0], root.children.slice(1))
  words.push(result)

  const lines: string[] = []
  let line = ''
  for (const word of words) {
    if (line && line.length + 1 + word.length > 80) {
      lines.push(line)
      line = word
    } else line = line ? `${line} ${word}` : word
  }
  lines.push(line)

  const escape = (value: string) => value.replace(/[\r\n]+/g, ' ').replace(/["\\]/g, '\\$&')
  return `${tags.map(([name, value]) => `[${name} "${escape(value)}"]`).join('\n')}\n\n${lines.join('\n')}\n`
}
