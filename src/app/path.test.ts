import { expect, it } from 'vitest'
import { normalizePath } from './path.ts'

it.each([
  ['/', '/'],
  ['', '/'],
  ['//', '/'],
  ['/review', '/review'],
  ['/review/', '/review'],
])('normalizes %j to %j', (input, expected) => {
  expect(normalizePath(input)).toBe(expected)
})
