export const PGN_TYPE = 'application/x-chess-pgn'

export function downloadText(fileName: string, content: BlobPart, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  // Revoking right away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Builds a name that is valid on every operating system. */
export function pgnFileName(headers: Readonly<Record<string, string>>): string {
  const known = [headers.White, headers.Black].filter((name) => name && name !== '?')
  const base = known
    .join(' vs ')
    .replace(/[^\p{L}\p{N} ._-]+/gu, '')
    .trim()
    .slice(0, 80)
  return `${base || 'boardzero-analysis'}.pgn`
}
