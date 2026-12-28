import { afterEach, describe, expect, it, vi } from 'vitest'
import { TurnError } from './api'
import { readErrorText, sendPhoto, shrunk } from './read'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('shrunk', () => {
  it.each([
    [4000, 3000, 1600, 1200],
    [3000, 4000, 1200, 1600],
    [800, 600, 800, 600],
  ])('fits %i by %i within 1600', (width, height, w, h) => {
    expect(shrunk(width, height)).toEqual({ width: w, height: h })
  })
})

describe('sendPhoto', () => {
  it('posts the photo and returns what was read', async () => {
    const answer = { marathi: 'प्रवेश बंद', hindi: 'प्रवेश बंद है', audio: null }
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => Response.json(answer))
    vi.stubGlobal('fetch', fetchMock)

    expect(await sendPhoto(new Blob(['x'], { type: 'image/jpeg' }))).toEqual(answer)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/read')
    expect((init.body as FormData).get('photo')).toBeInstanceOf(File)
  })

  it('throws the error code from the server', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: { code: 'no_text', message: '' } }, { status: 422 }),
    )

    await expect(sendPhoto(new Blob(['x']))).rejects.toEqual(new TurnError('no_text'))
  })
})

describe('readErrorText', () => {
  it.each(['no_text', 'too_large', 'rate_limited', 'network', 'read_failed'])(
    'has Hindi text for %s',
    (code) => {
      expect(readErrorText(code)).toMatch(/[\u0900-\u097F]/)
    },
  )
})
