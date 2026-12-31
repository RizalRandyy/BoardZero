import { endOfLine, getNode, pathTo, ROOT_ID, addMove, createGame, type Game } from '../chess/game.ts'
import { tryMove } from '../chess/position.ts'
import { useGame, type GameSession } from './game.ts'

/** Origins of normal games start at 0. */
const EXPLORER_ORIGIN = -1

const sessionOf = (game: Game, currentId = endOfLine(game, ROOT_ID)): GameSession => ({
  game,
  currentId,
  tipId: endOfLine(game, currentId),
  origin: EXPLORER_ORIGIN,
  past: [],
  future: [],
})

/** The game that is not on the board: the explorer's own while the user's is shown, and the other way around. */
let waiting: GameSession = sessionOf(createGame())
/** A line to continue with in Analysis after leaving the explorer. */
let carried: Game | null = null

/** The user's own game, also while the explorer has the board. */
export const userSession = (): GameSession => (useGame.getState().exploring ? waiting : useGame.getState())

/** Gives the explorer a board of its own, so that browsing openings never touches the user's game. */
export function enterExplorer(): () => void {
  waiting = useGame.getState().swap(waiting, true)
  return () => {
    // "Reset position" and similar actions start a new origin; the explorer always keeps its own.
    waiting = { ...useGame.getState().swap(waiting, false), origin: EXPLORER_ORIGIN }
    if (carried) {
      const game = carried
      carried = null
      useGame.getState().open(game)
      useGame.getState().last()
    }
  }
}

/** The moves up to a position as a game of its own, without variations and comments. */
function lineTo(game: Game, id: number): Game {
  const [root, ...nodes] = pathTo(game, id)
  return playSans(createGame(root!.fen), nodes.map((node) => node.move!.san))
}

function playSans(start: Game, sans: readonly string[]): Game {
  let game = start
  let id = ROOT_ID
  for (const san of sans) {
    const move = tryMove(getNode(game, id).fen, san)
    if (!move) break
    ;({ game, id } = addMove(game, id, move))
  }
  return game
}

/** Prepares the explorer to show the current position. Call before going to its page. */
export function exploreCurrent(): void {
  const { game, currentId } = useGame.getState()
  waiting = sessionOf(lineTo(game, currentId))
}

/** Shows an opening on the explorer's board. Undo brings the previous line back. */
export function showLine(moves: string): void {
  useGame.getState().open(playSans(createGame(), moves.split(' ')))
  useGame.getState().last()
}

/** Prepares Analysis to continue with the explorer's line. Call before going to its page. */
export function carryToAnalysis(): void {
  const { game, currentId } = useGame.getState()
  carried = lineTo(game, currentId)
}
