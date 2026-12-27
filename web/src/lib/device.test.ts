import { afterEach, describe, expect, it, vi } from 'vitest'
import worker from '../../../worker/attempts.ts?raw'
import { UUID, getDeviceId } from './device'

const blocked = () => {
  throw new DOMException('blocked', 'SecurityError')
}

function mockStorage(saved: string | null = null) {
  const storage = {
    getItem: vi.fn((_key: string) => saved),
    setItem: vi.fn((_key: string, value: string) => {
      saved = value
    }),
  }
  vi.stubGlobal('localStorage', storage)
  return storage
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getDeviceId', () => {
  it('checks ids with the same pattern as the Worker', () => {
    expect(worker).toContain(`const UUID = ${UUID}`)
  })

  it('makes a random id once and keeps it', () => {
    mockStorage()
    const id = getDeviceId()

    expect(id).toMatch(UUID)
    expect(getDeviceId()).toBe(id)
  })

  it('replaces a saved value that is not a valid id', () => {
    const storage = mockStorage('ramesh')
    const id = getDeviceId()

    expect(id).toMatch(UUID)
    expect(storage.setItem).toHaveBeenCalledWith(expect.any(String), id)
  })

  it.each([
    ['there is no storage', () => vi.stubGlobal('localStorage', undefined)],
    ['storage cannot be read', () => vi.stubGlobal('localStorage', { getItem: blocked })],
    [
      'storage is full',
      () => vi.stubGlobal('localStorage', { getItem: () => null, setItem: blocked }),
    ],
    [
      'the browser cannot make an id',
      () => {
        mockStorage()
        vi.stubGlobal('crypto', {})
      },
    ],
  ])('gives no id when %s', (_name, setUp) => {
    setUp()

    expect(getDeviceId()).toBeNull()
  })
})
