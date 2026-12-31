// Turns the Lichess openings dataset into one line per position:
//   position <tab> number of named lines through it [<tab> ECO <tab> name <tab> moves]
// Usage: node scripts/build-openings.mjs <folder with a.tsv … e.tsv>
// Source: https://github.com/lichess-org/chess-openings (CC0), see THIRD_PARTY.md for the version.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'

const folder = process.argv[2]
if (!folder) throw new Error('Pass the folder that contains a.tsv to e.tsv.')

const lines = new Map()
const names = new Map()
for (const file of ['a', 'b', 'c', 'd', 'e']) {
  for (const row of readFileSync(join(folder, `${file}.tsv`), 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = row.split('\t')
    const moves = pgn.split(/\s+/).filter((word) => !/^\d+\.+$/.test(word))
    const chess = new Chess()
    // The move counters do not matter: the same position can be reached in more than one way.
    const key = () => chess.fen().split(' ').slice(0, 4).join(' ')
    const passed = new Set([key()])
    for (const san of moves) {
      chess.move(san)
      passed.add(key())
    }
    for (const position of passed) lines.set(position, (lines.get(position) ?? 0) + 1)
    if (names.has(key())) console.warn(`Two names for one position: ${name} / ${names.get(key())}`)
    names.set(key(), [eco, name, moves.join(' ')].join('\t'))
  }
}
const rows = [...lines].map(([position, count]) => [position, count, names.get(position)].filter(Boolean).join('\t'))
writeFileSync(new URL('../src/data/openings.txt', import.meta.url), rows.sort().join('\n') + '\n')
console.log(`${lines.size} positions, ${names.size} names`)
