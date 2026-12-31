const NAG_SYMBOLS: Readonly<Record<number, string>> = {
  1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!',
  10: '=', 13: '∞', 14: '⩲', 15: '⩱', 16: '±', 17: '∓', 18: '+−', 19: '−+',
}

/** Glyphs that judge a move. A move carries at most one of these. */
export const MOVE_GLYPHS = [
  { nag: 3, symbol: '!!', name: 'Brilliant move' },
  { nag: 1, symbol: '!', name: 'Good move' },
  { nag: 5, symbol: '!?', name: 'Interesting move' },
  { nag: 6, symbol: '?!', name: 'Dubious move' },
  { nag: 2, symbol: '?', name: 'Mistake' },
  { nag: 4, symbol: '??', name: 'Blunder' },
] as const

/** Sets the judgement of a move, or removes it when it is already set. Other glyphs are kept. */
export function toggleGlyph(nags: readonly number[], nag: number): number[] {
  const others = nags.filter((value) => !MOVE_GLYPHS.some((glyph) => glyph.nag === value))
  return nags.includes(nag) ? others : [nag, ...others]
}

/** Replaces the readable part of a comment and keeps embedded commands such as clock times. */
export function editComment(original: string, text: string): string {
  const commands = original.match(/\[%[^\]]*\]/g) ?? []
  return [...commands, readableComment(text)].filter(Boolean).join(' ')
}

export function nagText(nags: readonly number[]): string {
  return nags.map((nag) => NAG_SYMBOLS[nag] ?? '').join('')
}

/** Hides embedded commands such as [%clk 0:10:00]; they stay in the data for export. */
export function readableComment(comment: string): string {
  return comment.replace(/\[%[^\]]*\]/g, '').replace(/\s+/g, ' ').trim()
}
