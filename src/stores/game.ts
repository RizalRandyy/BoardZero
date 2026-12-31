import { create } from 'zustand'
import { editComment, toggleGlyph } from '../chess/annotations.ts'
import {
  addMove,
  createGame,
  deleteFrom,
  endOfLine,
  findChild,
  getNode,
  mainLineAncestor,
  pathTo,
  promoteToMainLine,
  ROOT_ID,
  updateNode,
  type Game,
  type PlayedMove,
} from '../chess/game.ts'
import type { LineStep } from '../chess/notation.ts'
import { tryMove, type MoveInput } from '../chess/position.ts'

const UNDO_LIMIT = 200

let origins = 0

interface Snapshot {
  game: Game
  currentId: number
  /** End of the line being followed, so "next" returns into a variation after stepping back. */
  tipId: number
  /** Stays the same through all edits of one game and changes when another one is opened. */
  origin: number
}

/** An engine line shown on the board without touching the game. */
export interface Preview {
  steps: readonly LineStep[]
  /** How many steps are on the board; 0 is the position the line starts from. */
  index: number
  /** Where ending the preview leads, when it did not start from the current move. */
  returnTo?: number
}

export interface GameSession extends Snapshot {
  past: readonly Snapshot[]
  future: readonly Snapshot[]
}

interface GameState extends Snapshot {
  /** True while the Opening Explorer has its own game on the board instead of the user's. */
  exploring: boolean
  preview: Preview | null
  past: readonly Snapshot[]
  future: readonly Snapshot[]
  playing: boolean
  /** Plays a legal move from the current position. Returns false when the move is not legal. */
  play: (move: MoveInput) => boolean
  /** Replaces the whole analysis. Undo brings the previous one back. */
  open: (game: Game) => void
  goTo: (id: number) => void
  first: () => void
  previous: () => void
  next: () => void
  last: () => void
  /** Clears all moves but keeps the starting position. */
  reset: () => void
  /** Removes the current move and everything after it. */
  deleteCurrent: () => void
  promoteCurrent: () => void
  returnToMainLine: () => void
  setComment: (id: number, text: string) => void
  toggleGlyph: (id: number, nag: number) => void
  /** Changes game details such as the players. Empty values remove the detail. */
  setHeaders: (changes: Readonly<Record<string, string>>) => void
  startPreview: (steps: readonly LineStep[], index: number) => void
  /** Previews what could have been played instead of a move, from its first step. */
  startAlternative: (id: number, steps: readonly LineStep[], index: number) => void
  endPreview: () => void
  /** Adds the previewed line to the game, as a variation when the game already continues. */
  adoptPreview: () => void
  undo: () => void
  redo: () => void
  /** Puts another game on the board, with its own history, and returns the one that was there. */
  swap: (session: GameSession, exploring: boolean) => GameSession
  setPlaying: (playing: boolean) => void
}

const snapshot = ({ game, currentId, tipId, origin }: Snapshot): Snapshot => ({ game, currentId, tipId, origin })

export function nextNodeId({ game, currentId, tipId }: Omit<Snapshot, 'origin'>): number | null {
  let id: number | null = tipId
  while (id !== null) {
    const { parentId }: { parentId: number | null } = getNode(game, id)
    if (parentId === currentId) return id
    id = parentId
  }
  return getNode(game, currentId).children[0] ?? null
}

export const boardFen = ({ game, currentId, preview }: GameState): string =>
  preview && preview.index > 0 ? preview.steps[preview.index - 1]!.fen : getNode(game, currentId).fen

export const boardMove = ({ game, currentId, preview }: GameState): PlayedMove | null =>
  preview && preview.index > 0 ? preview.steps[preview.index - 1]!.move : getNode(game, currentId).move

export const canGoBack = ({ currentId, preview }: GameState): boolean =>
  preview ? preview.index > 0 : currentId !== ROOT_ID

export const canGoForward = (state: GameState): boolean =>
  state.preview ? state.preview.index < state.preview.steps.length : nextNodeId(state) !== null

export const useGame = create<GameState>()((set, get) => {
  /** Applies an edit and records it for undo. */
  const commit = (next: Omit<Snapshot, 'origin'> & { origin?: number }) =>
    set((state) => ({
      ...next,
      past: [...state.past, snapshot(state)].slice(-UNDO_LIMIT),
      future: [],
      playing: false,
      preview: null,
    }))

  const move = (id: number) => {
    const { game, tipId } = get()
    const onLine = pathTo(game, tipId).some((node) => node.id === id)
    set({ preview: null, currentId: id, tipId: onLine ? tipId : endOfLine(game, id) })
  }

  /** Applies an edit that keeps the current move in place. */
  const edit = (game: Game) => {
    const { currentId } = get()
    commit({ game, currentId, tipId: endOfLine(game, currentId) })
  }

  /** The last comment edit, so that typing a comment is one undo step instead of one per letter. */
  let typed: { game: Game; id: number } | null = null

  const seek = (index: number) =>
    set(({ preview }) => ({
      preview: preview && { ...preview, index: Math.min(Math.max(index, 0), preview.steps.length) },
    }))

  const open = (game: Game) => commit({ game, currentId: ROOT_ID, tipId: endOfLine(game, ROOT_ID), origin: ++origins })

  return {
    game: createGame(),
    currentId: ROOT_ID,
    tipId: ROOT_ID,
    origin: 0,
    exploring: false,
    past: [],
    future: [],
    playing: false,
    preview: null,

    play: (input) => {
      const { game, currentId, preview } = get()
      if (preview) return false
      const played = tryMove(getNode(game, currentId).fen, input)
      if (!played) return false
      const existing = findChild(game, currentId, played.from + played.to + (played.promotion ?? ''))
      if (existing) {
        set({ playing: false })
        move(existing.id)
      } else {
        const added = addMove(game, currentId, played)
        commit({ game: added.game, currentId: added.id, tipId: added.id })
      }
      return true
    },
    open,
    goTo: (id) => {
      set({ playing: false })
      move(id)
    },
    first: () => {
      if (get().preview) seek(0)
      else set({ currentId: ROOT_ID, playing: false })
    },
    previous: () => {
      const { game, currentId, preview } = get()
      if (preview) seek(preview.index - 1)
      else set({ currentId: getNode(game, currentId).parentId ?? currentId, playing: false })
    },
    // Also used by playback, so it leaves `playing` alone.
    next: () => {
      const { preview } = get()
      const id = nextNodeId(get())
      if (preview) seek(preview.index + 1)
      else if (id !== null) move(id)
    },
    last: () => {
      const { preview } = get()
      if (preview) seek(preview.steps.length)
      else set((state) => ({ currentId: state.tipId, playing: false }))
    },
    deleteCurrent: () => {
      const { game, currentId } = get()
      const { parentId } = getNode(game, currentId)
      if (parentId === null) return
      const next = deleteFrom(game, currentId)
      commit({ game: next, currentId: parentId, tipId: endOfLine(next, parentId) })
    },
    promoteCurrent: () => {
      const { game, currentId } = get()
      edit(promoteToMainLine(game, currentId))
    },
    returnToMainLine: () => {
      const { game, currentId } = get()
      const id = mainLineAncestor(game, currentId)
      set({ currentId: id, tipId: endOfLine(game, id), playing: false, preview: null })
    },
    setComment: (id, text) => {
      const { game } = get()
      const { comment } = getNode(game, id)
      const next = editComment(comment, text)
      if (next === comment) return
      const updated = updateNode(game, id, { comment: next })
      if (typed?.game === game && typed.id === id) set({ game: updated, future: [] })
      else edit(updated)
      typed = { game: updated, id }
    },
    toggleGlyph: (id, nag) => {
      const { game } = get()
      edit(updateNode(game, id, { nags: toggleGlyph(getNode(game, id).nags, nag) }))
    },
    setHeaders: (changes) => {
      const { game } = get()
      const headers = Object.fromEntries(
        Object.entries({ ...game.headers, ...changes }).filter(([name, value]) => value.trim() || !(name in changes)),
      )
      const names = new Set([...Object.keys(headers), ...Object.keys(game.headers)])
      if ([...names].some((name) => headers[name] !== game.headers[name])) edit({ ...game, headers })
    },
    startPreview: (steps, index) => set({ preview: { steps, index }, playing: false }),
    startAlternative: (id, steps, index) =>
      set(({ game, currentId }) => ({
        currentId: getNode(game, id).parentId ?? currentId,
        preview: { steps, index, returnTo: id },
        playing: false,
      })),
    endPreview: () => set(({ preview, currentId }) => ({ preview: null, currentId: preview?.returnTo ?? currentId })),
    adoptPreview: () => {
      const { preview, currentId } = get()
      if (!preview) return
      let { game } = get()
      let id = currentId
      let shownId = currentId
      preview.steps.forEach(({ move: step }, index) => {
        const existing = findChild(game, id, step.uci)
        if (existing) id = existing.id
        else {
          const played = tryMove(getNode(game, id).fen, step.san)
          if (!played) throw new Error(`Previewed move ${step.san} is not legal`)
          ;({ game, id } = addMove(game, id, played))
        }
        if (index < preview.index) shownId = id
      })
      if (game === get().game) set({ currentId: shownId, tipId: id, preview: null })
      else commit({ game, currentId: shownId, tipId: id })
    },
    reset: () => {
      const { game } = get()
      const { Result: _result, ...headers } = game.headers
      open(createGame(getNode(game, ROOT_ID).fen, headers))
    },
    undo: () =>
      set((state) => {
        const previous = state.past.at(-1)
        if (!previous) return state
        return { ...previous, preview: null, past: state.past.slice(0, -1), future: [snapshot(state), ...state.future], playing: false }
      }),
    redo: () =>
      set((state) => {
        const [next, ...future] = state.future
        if (!next) return state
        return { ...next, preview: null, past: [...state.past, snapshot(state)], future, playing: false }
      }),
    swap: (session, exploring) => {
      const { past, future } = get()
      const previous = { ...snapshot(get()), past, future }
      set({ ...session, exploring, playing: false, preview: null })
      return previous
    },
    setPlaying: (playing) => set({ playing }),
  }
})
