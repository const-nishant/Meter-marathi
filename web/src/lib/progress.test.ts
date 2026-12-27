import { afterEach, describe, expect, it, vi } from 'vitest'
import lesson from '../../../lessons/destination.json'
import type { LineResult } from './drill'
import { readProgress, savePractised, saveProgress } from './progress'

const results: LineResult[] = lesson.turns.map((_turn, i) =>
  i === 0 ? { outcome: 'missed', sayThis: 'हो.' } : { outcome: 'first', sayThis: '' },
)
const saved = { t1: 'missed', t2: 'first', t3: 'first', t4: 'first', t5: 'first' }

const blocked = () => {
  throw new DOMException('blocked', 'SecurityError')
}

function mockStorage(value: string | null = null) {
  vi.stubGlobal('localStorage', {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next
    },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('saved progress', () => {
  it('keeps how each line went, and nothing the driver said', () => {
    mockStorage()
    saveProgress(lesson, results)

    expect(readProgress()).toEqual({ destination: saved })
  })

  it('keeps the other lessons', () => {
    mockStorage(JSON.stringify({ route: { t1: 'retry' } }))
    saveProgress(lesson, results)

    expect(readProgress()).toEqual({ route: { t1: 'retry' }, destination: saved })
  })

  it.each(['not json', 'null', '[1]', '7'])('starts again when the saved value is %s', (value) => {
    mockStorage(value)
    expect(readProgress()).toEqual({})

    saveProgress(lesson, results)
    expect(readProgress()).toEqual({ destination: saved })
  })

  it.each([
    ['there is no storage', () => vi.stubGlobal('localStorage', undefined)],
    ['storage cannot be read', () => vi.stubGlobal('localStorage', { getItem: blocked })],
    [
      'storage is full',
      () => vi.stubGlobal('localStorage', { getItem: () => null, setItem: blocked }),
    ],
  ])('carries on when %s', (_name, setUp) => {
    setUp()

    expect(() => saveProgress(lesson, results)).not.toThrow()
    expect(readProgress()).toEqual({})
  })
})

describe('a run with only some of a lesson', () => {
  it('keeps what was saved for the other lines', () => {
    mockStorage(JSON.stringify({ destination: { t2: 'missed' } }))
    saveProgress({ ...lesson, turns: [lesson.turns[0]] }, [results[0]])

    expect(readProgress()).toEqual({ destination: { t1: 'missed', t2: 'missed' } })
  })
})

describe('a phrase said right in practice', () => {
  it('is saved as right, and nothing else changes', () => {
    mockStorage(JSON.stringify({ route: { t1: 'retry' }, destination: saved }))
    savePractised('destination', 't1')

    expect(readProgress()).toEqual({
      route: { t1: 'retry' },
      destination: { ...saved, t1: 'first' },
    })
  })

  it('carries on when it cannot be saved', () => {
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: blocked })

    expect(() => savePractised('destination', 't1')).not.toThrow()
  })
})
