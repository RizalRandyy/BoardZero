import { expect, test } from '@playwright/test'

// Chessground rounds its board to whole device pixels per square; the squares drawn below must follow.
for (const scale of [1, 1.25, 1.5]) {
  test(`highlights cover their squares at ${scale * 100}% display scale`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, deviceScaleFactor: scale })
    const page = await context.newPage()
    await page.goto('/')
    await page.getByRole('button', { name: 'Load FEN' }).click()
    await page.getByLabel('Position in FEN notation').fill('4k3/8/8/8/8/8/8/4K2R w K - 0 1')
    await page.getByRole('button', { name: 'Load position' }).click()

    const offsets = () =>
      page.evaluate(() => {
        const cells = document.querySelectorAll('[data-testid="board-surface"] > div')
        const rook = document.querySelector('cg-board piece.rook')!.getBoundingClientRect()
        const h1 = cells[63]!.getBoundingClientRect()
        return Math.max(
          ...(['left', 'top', 'right', 'bottom'] as const).map((side) => Math.abs(rook[side] - h1[side])),
        )
      })
    for (const [width, height] of [[1366, 651], [1283, 723], [1440, 905], [811, 1177], [393, 851]] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(offsets, { message: `offset in px at ${width}x${height}`, timeout: 2000 }).toBeLessThan(0.51)
    }
    if (scale === 1) {
      const bar = (await page.getByRole('img', { name: /evaluation/i }).boundingBox())!
      const surface = (await page.getByTestId('board-surface').boundingBox())!
      expect(Math.abs(bar.height - surface.height), 'bar and board end level').toBeLessThan(0.51)
    }
    await context.close()
  })
}
