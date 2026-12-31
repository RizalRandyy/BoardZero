import { DEFAULT_POSITION } from 'chess.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { numberMoves, playLine } from '../chess/notation.ts'
import { EngineClient, type EngineWorker, type SearchRequest } from './engineClient.ts'
import { formatScore, toWhiteView, whiteShare } from './score.ts'
import { goCommand, parseInfo, positionCommand, type UciInfo } from './uci.ts'

const sansOf = (fen: string, moves: string[]) => playLine(fen, moves).map((step) => step.move.san)

describe('parseInfo', () => {
  it('reads a real Stockfish line', () => {
    expect(
      parseInfo('info depth 18 seldepth 22 multipv 2 score cp -228 nodes 371388 nps 401500 hashfull 164 time 925 pv h5g5 f6e4'),
    ).toEqual({
      depth: 18,
      multiPv: 2,
      score: { type: 'cp', value: -228 },
      nodes: 371388,
      nodesPerSecond: 401500,
      timeMs: 925,
      pv: ['h5g5', 'f6e4'],
    })
  })

  it('reads mates and promotions', () => {
    expect(parseInfo('info depth 5 score mate -3 pv a7a8q')).toMatchObject({
      score: { type: 'mate', value: -3 },
      multiPv: 1,
      pv: ['a7a8q'],
    })
  })

  it.each([
    'info string NNUE evaluation using nn.nnue',
    'info depth 0 score cp 0',
    'info depth 9 currmove e2e4 currmovenumber 1',
    'info depth 9 score cp 20 lowerbound nodes 5 pv e2e4',
    'info depth 9 score cp x pv e2e4',
    'info depth 9 score cp 10 pv garbage',
    'bestmove e2e4 ponder e7e5',
    '',
  ])('ignores %j', (line) => expect(parseInfo(line)).toBeNull())
})

describe('scores', () => {
  it('converts to White’s point of view', () => {
    expect(toWhiteView({ type: 'cp', value: 50 }, 'w')).toEqual({ type: 'cp', value: 50 })
    expect(toWhiteView({ type: 'cp', value: 50 }, 'b')).toEqual({ type: 'cp', value: -50 })
    expect(toWhiteView({ type: 'mate', value: -2 }, 'b')).toEqual({ type: 'mate', value: 2 })
    expect(Object.is(toWhiteView({ type: 'cp', value: 0 }, 'b').value, 0)).toBe(true)
  })

  it.each([
    ['cp', 35, '+0.35'],
    ['cp', -120, '−1.20'],
    ['cp', 0, '0.00'],
    ['mate', 3, 'M3'],
    ['mate', -3, '−M3'],
  ] as const)('formats %s %d as %s', (type, value, text) => expect(formatScore({ type, value })).toBe(text))

  it('never prints a signed zero when rounding', () => {
    expect(formatScore({ type: 'cp', value: -3 }, 1)).toBe('0.0')
  })

  it('scales the bar symmetrically and flattens out for large scores', () => {
    const share = (value: number) => whiteShare({ type: 'cp', value })
    expect(share(0)).toBe(0.5)
    expect(share(150) + share(-150)).toBeCloseTo(1)
    expect(share(100) - share(0)).toBeGreaterThan(2 * (share(600) - share(500)))
    expect(share(5000)).toBeLessThan(1)
    expect(whiteShare({ type: 'mate', value: 9 })).toBe(1)
    expect(whiteShare({ type: 'mate', value: -1 })).toBe(0)
  })
})

describe('commands and notation', () => {
  it('builds UCI commands', () => {
    expect(positionCommand('F', [])).toBe('position fen F')
    expect(positionCommand('F', ['e2e4', 'e7e5'])).toBe('position fen F moves e2e4 e7e5')
    expect(goCommand({ type: 'depth', depth: 18 })).toBe('go depth 18')
    expect(goCommand({ type: 'time', seconds: 3 })).toBe('go movetime 3000')
    expect(goCommand({ type: 'infinite' })).toBe('go infinite')
  })

  it('writes engine lines in SAN with move numbers', () => {
    const sans = sansOf(DEFAULT_POSITION, ['e2e4', 'e7e5', 'g1f3', 'b8c6'])
    expect(numberMoves(DEFAULT_POSITION, sans)).toEqual(['1. e4', 'e5', '2. Nf3', 'Nc6'])
    const black = '4k3/8/8/8/8/8/4p3/2K5 b - - 0 30'
    expect(numberMoves(black, sansOf(black, ['e2e1q', 'c1c2', 'e1e2']))).toEqual(['30... e1=Q+', '31. Kc2', 'Qe2+'])
  })

  it('stops at an illegal engine move', () => {
    expect(sansOf(DEFAULT_POSITION, ['e2e4', 'e2e4', 'd7d5'])).toEqual(['e4'])
  })
})

class FakeWorker implements EngineWorker {
  sent: string[] = []
  terminated = false
  onmessage: EngineWorker['onmessage'] = null
  onerror: EngineWorker['onerror'] = null
  postMessage(command: string) {
    this.sent.push(command)
  }
  terminate() {
    this.terminated = true
  }
  say(...lines: string[]) {
    for (const data of lines) (this.onmessage as unknown as (event: { data: string }) => void)?.({ data })
  }
}

describe('EngineClient', () => {
  let worker: FakeWorker
  let client: EngineClient
  const onFailure = vi.fn()
  const info = (move: string) => `info depth 1 score cp 1 pv ${move}`

  const request = (move: string) => {
    const seen: string[] = []
    const onDone = vi.fn()
    const search: SearchRequest = {
      startFen: move,
      moves: [],
      limit: { type: 'depth', depth: 9 },
      multiPv: 1,
      onInfo: ({ pv }: UciInfo) => seen.push(...pv),
      onDone,
    }
    return { search, seen, onDone }
  }

  beforeEach(async () => {
    vi.useFakeTimers()
    onFailure.mockReset()
    worker = new FakeWorker()
    client = new EngineClient(async () => worker, onFailure)
    await vi.advanceTimersByTimeAsync(0)
  })
  afterEach(() => vi.useRealTimers())
  const boot = () => worker.say('Stockfish 19', 'uciok', 'readyok')

  it('waits for the handshake, then runs only the latest request', () => {
    client.search(request('a').search)
    client.search(request('b').search)
    expect(worker.sent).toEqual(['uci'])
    boot()
    expect(worker.sent.slice(-2)).toEqual(['position fen b', 'go depth 9'])
    expect(worker.sent.join()).not.toContain('fen a')
  })

  it('drops output of a replaced search and starts the next one only after bestmove', () => {
    const first = request('a')
    const second = request('b')
    boot()
    client.search(first.search)
    worker.say(info('a2a3'))
    client.search(second.search)
    expect(worker.sent.at(-1)).toBe('stop')
    worker.say(info('a2a4'))
    expect(worker.sent.at(-1)).toBe('stop')
    worker.say('bestmove a2a4', info('b2b3'), 'bestmove b2b3')
    expect(first.seen).toEqual(['a2a3'])
    expect(first.onDone).not.toHaveBeenCalled()
    expect(second.seen).toEqual(['b2b3'])
    expect(second.onDone).toHaveBeenCalledOnce()
  })

  it('sends stop once and keeps the results when the user stops', () => {
    const only = request('a')
    boot()
    client.search(only.search)
    client.stop()
    client.stop()
    expect(worker.sent.filter((command) => command === 'stop')).toHaveLength(1)
    worker.say(info('a2a3'), 'bestmove a2a3')
    expect(only.seen).toEqual(['a2a3'])
    expect(only.onDone).toHaveBeenCalledOnce()
  })

  it('changes MultiPV only when needed', () => {
    boot()
    client.search({ ...request('a').search, multiPv: 3 })
    worker.say('bestmove a2a3')
    client.search({ ...request('b').search, multiPv: 3 })
    expect(worker.sent.filter((command) => command.includes('MultiPV'))).toEqual(['setoption name MultiPV value 3'])
  })

  it('reports a worker error once and shuts down', () => {
    boot()
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    ;(worker.onerror as unknown as (event: { message: string }) => void)({ message: 'boom' })
    vi.runAllTimers()
    expect(onFailure.mock.calls).toEqual([['The engine stopped because of an internal error.']])
    expect(worker.terminated).toBe(true)
  })

  it('reports a failed download, and drops a worker that arrives after closing', async () => {
    client = new EngineClient(() => Promise.reject(new Error('offline')), onFailure)
    await vi.advanceTimersByTimeAsync(0)
    expect(onFailure.mock.calls).toEqual([['offline']])

    const late = new FakeWorker()
    new EngineClient(async () => late, onFailure).close()
    await vi.advanceTimersByTimeAsync(0)
    expect(late.terminated).toBe(true)
    expect(late.sent).toEqual([])
  })

  it('fails when the engine never starts or ignores stop', async () => {
    vi.advanceTimersByTime(30_000)
    expect(onFailure).toHaveBeenCalledWith(expect.stringContaining('too long to start'))

    const hung = new FakeWorker()
    const next = new EngineClient(async () => hung, onFailure)
    await vi.advanceTimersByTimeAsync(0)
    hung.say('uciok', 'readyok')
    next.search(request('a').search)
    vi.advanceTimersByTime(600_000)
    expect(hung.terminated).toBe(false)
    next.stop()
    vi.advanceTimersByTime(5_000)
    expect(onFailure).toHaveBeenLastCalledWith(expect.stringContaining('stopped responding'))
  })
})
