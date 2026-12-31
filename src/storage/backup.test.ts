import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFERENCES } from '../stores/preferences.ts'
import { planRestore, readBackup, writeBackup, type BackupEntry } from './backup.ts'
import { readRecord } from './records.ts'

const entry = (id: string, updatedAt = 5, known: unknown[] = []): BackupEntry => ({
  record: readRecord({ id, name: `Game "${id}"`, pgn: '1. e4 { ♞ \\ } e5 *', createdAt: 1, updatedAt })!,
  evaluations: { id, nodeCount: 3, known, review: [] },
})

describe('backup', () => {
  it('comes back the same', () => {
    const entries = [entry('a'), { ...entry('b'), evaluations: null }]
    const preferences = { ...DEFAULT_PREFERENCES, theme: 'light' as const, engineLines: 5 }
    expect(readBackup(writeBackup(entries, preferences, 1_800_000_000_000).join(''))).toEqual({
      createdAt: 1_800_000_000_000, entries, damaged: 0, preferences,
    })
    expect(readBackup(writeBackup([], preferences).join('')).entries).toEqual([])
  })

  it('rejects other files with a reason', () => {
    const whole = writeBackup([entry('a')], DEFAULT_PREFERENCES).join('')
    expect(() => readBackup('1. e4 e5 *')).toThrow('PGN')
    expect(() => readBackup(whole.slice(0, -20))).toThrow('not a complete')
    for (const other of ['null', '[]', '{}', '{"app":"BoardZero"}', '{"app":"Other","format":1,"analyses":[]}']) {
      expect(() => readBackup(other)).toThrow('not a BoardZero backup')
    }
    expect(() => readBackup('{"app":"BoardZero","format":2,"analyses":[]}')).toThrow('newer version')
  })

  it('skips damaged entries and repairs settings', () => {
    const good = entry('a')
    const backup = readBackup(JSON.stringify({
      app: 'BoardZero', format: 1, createdAt: 'x', preferences: { theme: 'pink', engineLines: 4 },
      analyses: [null, 3, {}, { record: { id: 'x' } }, good, { ...entry('b'), evaluations: 'x' }, { ...good, record: { ...good.record, name: 'Last' } }],
    }))
    expect(backup).toMatchObject({ createdAt: 0, damaged: 4, preferences: { theme: 'dark', engineLines: 4 } })
    expect(backup.entries.map(({ record, evaluations }) => [record.id, record.name, evaluations !== null])).toEqual([
      ['a', 'Last', true],
      ['b', 'Game "b"', false],
    ])
  })

  it('never replaces newer work', () => {
    const backup = entry('a', 5, [1, 2])
    const { record } = backup
    expect(planRestore(backup, undefined, undefined)).toBe('add')
    expect(planRestore(backup, { ...record, updatedAt: 4 }, undefined)).toBe('replace')
    expect(planRestore(backup, { ...record, updatedAt: 6 }, undefined)).toBe('keep')
    expect(planRestore(backup, { id: 'a' }, undefined)).toBe('replace')
    expect(planRestore(backup, record, { known: [1], review: [] })).toBe('replace')
    expect(planRestore(backup, record, { known: [1], review: [2] })).toBe('keep')
    expect(planRestore(backup, { ...record, pgn: '1. d4 *' }, undefined)).toBe('keep')
  })
})
