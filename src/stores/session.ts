import { DEFAULT_POSITION } from 'chess.js'
import { getNode, ROOT_ID, type Game } from '../chess/game.ts'
import { parsePgn, toPgn } from '../chess/pgn.ts'
import { nodesInOrder } from '../storage/records.ts'
import { userSession } from './explorer.ts'
import { useGame } from './game.ts'
import { relink, useLibrary } from './library.ts'

const KEY = 'boardzero.session'

const isEmpty = (game: Game) => {
  const root = getNode(game, ROOT_ID)
  return root.children.length === 0 && root.fen === DEFAULT_POSITION && !root.comment && Object.keys(game.headers).length === 0
}

function remember(): void {
  const { game, currentId, origin } = userSession()
  try {
    if (isEmpty(game)) sessionStorage.removeItem(KEY)
    else {
      const place = nodesInOrder(game).findIndex(({ id }) => id === currentId)
      sessionStorage.setItem(KEY, JSON.stringify({ pgn: toPgn(game), place, saved: useLibrary.getState().links.get(origin) }))
    }
  } catch {
    // Storage is blocked or full: a reload then starts with an empty board.
  }
}

function restore(): void {
  try {
    const { pgn, place, saved } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as { pgn?: unknown; place?: unknown; saved?: unknown }
    if (typeof pgn !== 'string') return
    const { game } = parsePgn(pgn)
    useGame.getState().open(game)
    const node = nodesInOrder(game)[Number(place)]
    if (node) useGame.getState().goTo(node.id)
    // There is nothing before this to undo.
    useGame.setState({ past: [] })
    if (typeof saved === 'string') relink(saved, pgn).catch(console.error)
  } catch (cause) {
    console.error(cause)
  }
}

/** Keeps the game of this tab through a reload, saved or not. */
export function keepSession(): void {
  restore()
  window.addEventListener('pagehide', remember)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') remember()
  })
}
