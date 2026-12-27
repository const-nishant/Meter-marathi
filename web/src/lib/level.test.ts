import { afterEach, describe, expect, it, vi } from 'vitest'
import { readLevel, saveLevel } from './level'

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

describe('saved level', () => {
  it('starts as beginner', () => {
    mockStorage()
    expect(readLevel()).toBe('beginner')
  })

  it('remembers the choice', () => {
    mockStorage()

    saveLevel('confident')
    expect(readLevel()).toBe('confident')

    saveLevel('beginner')
    expect(readLevel()).toBe('beginner')
  })

  it.each(['', 'expert', 'null', '{"level":"confident"}'])('ignores a bad value: %j', (value) => {
    mockStorage(value)
    expect(readLevel()).toBe('beginner')
  })

  it.each([
    ['there is no storage', () => vi.stubGlobal('localStorage', undefined)],
    [
      'storage is blocked',
      () => vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked }),
    ],
  ])('carries on as beginner when %s', (_name, setUp) => {
    setUp()

    expect(() => saveLevel('confident')).not.toThrow()
    expect(readLevel()).toBe('beginner')
  })
})
