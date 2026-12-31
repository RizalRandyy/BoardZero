import { beforeEach, expect, it } from 'vitest'
import { endOfLine, pathTo, ROOT_ID } from '../chess/game.ts'
import { carryToAnalysis, enterExplorer, exploreCurrent, showLine } from './explorer.ts'
import { useGame } from './game.ts'

const state = () => useGame.getState()
const line = () => pathTo(state().game, endOfLine(state().game, ROOT_ID)).slice(1).map((node) => node.move!.san).join(' ')

beforeEach(() => useGame.setState(useGame.getInitialState(), true))

it('browses openings without touching the user’s game or its undo history', () => {
  state().play({ from: 'd2', to: 'd4' })
  const { game, past, origin } = state()
  const leave = enterExplorer()
  expect(state().exploring).toBe(true)
  showLine('e4 c5 Nf3')
  state().play({ from: 'd7', to: 'd6' })
  leave()
  expect(state()).toMatchObject({ exploring: false, origin })
  expect(state().game).toBe(game)
  expect(state().past).toBe(past)

  const again = enterExplorer()
  expect(line()).toBe('e4 c5 Nf3 d6')
  again()
})

it('takes a line from Analysis and brings one back as a new game', () => {
  state().play({ from: 'e2', to: 'e4' })
  state().play({ from: 'e7', to: 'e5' })
  state().previous()
  const { origin } = state()
  exploreCurrent()
  const leave = enterExplorer()
  expect(line()).toBe('e4')
  state().play({ from: 'c7', to: 'c5' })
  carryToAnalysis()
  leave()
  expect(line()).toBe('e4 c5')
  expect(state().origin).not.toBe(origin)
  state().undo()
  expect(line()).toBe('e4 e5')
  expect(state().origin).toBe(origin)
})
