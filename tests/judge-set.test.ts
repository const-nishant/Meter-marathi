import { describe, expect, it } from 'vitest'
import lesson from '../lessons/destination.json'
import cases from '../scripts/judge-cases.json'
import { summarise } from '../scripts/score'

describe('judge test set', () => {
  it('has 30 different replies, all for real turns', () => {
    const turns = lesson.turns.map((turn) => turn.id)

    expect(cases).toHaveLength(30)
    expect(new Set(cases.map((c) => c.turnId + c.reply)).size).toBe(30)
    for (const c of cases) {
      expect(turns).toContain(c.turnId)
      expect(['pass', 'retry']).toContain(c.expected)
      expect(c.kind).not.toBe('')
    }
  })

  it('has both labels for every turn', () => {
    for (const { id } of lesson.turns) {
      const labels = cases.filter((c) => c.turnId === id).map((c) => c.expected)
      expect(labels).toContain('pass')
      expect(labels).toContain('retry')
    }
  })

  it('keeps failed calls out of the accuracy', () => {
    const result = (expected: string, got: string | null) => ({ expected, got })

    expect(
      summarise([result('pass', 'pass'), result('retry', 'pass'), result('retry', null)]),
    ).toEqual({ right: 1, judged: 2, errors: 1, misses: [result('retry', 'pass')] })
  })
})
