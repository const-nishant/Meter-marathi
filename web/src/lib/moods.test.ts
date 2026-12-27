import { afterEach, describe, expect, it, vi } from 'vitest'
import { moods, nextMood } from './moods'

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

describe('nextMood', () => {
  it('can start with any mood', () => {
    const picked = [0, 0.5, 0.99].map((random) => {
      mockStorage()
      return nextMood(null, () => random)
    })

    expect(picked).toEqual(moods)
  })

  it.each([0, 0.5, 0.99])('changes the mood on every new run (random %d)', (random) => {
    mockStorage()

    for (const { id } of moods) expect(nextMood(id, () => random).id).not.toBe(id)
  })

  it('remembers the last mood on the next page', () => {
    mockStorage()
    const first = nextMood(null, () => 0)

    expect(nextMood(undefined, () => 0)).not.toBe(first)
  })

  it('works with a bad saved mood', () => {
    mockStorage('angry')
    expect(moods).toContain(nextMood())
  })

  it('works when storage is blocked', () => {
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(moods).toContain(nextMood())
  })
})

describe('moods', () => {
  it('sound different and say so in Hindi', () => {
    expect(new Set(moods.map(({ speed }) => speed)).size).toBe(moods.length)
    for (const { text } of moods) expect(text).toMatch(/^[\u0900-\u097F -]+$/)
  })
})
