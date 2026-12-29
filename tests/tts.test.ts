import { afterEach, describe, expect, it, vi } from 'vitest'
import { speak } from '../worker/tts'

function stubTts(reply: () => Response) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => reply())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('speak', () => {
  it('asks Bulbul for Hindi MP3 and returns it as a data URL', async () => {
    const fetchMock = stubTts(() => Response.json({ audios: ['SUQz'] }))

    expect(await speak('फिर से बोलिए।', 'hi', 'test-key')).toBe('data:audio/mpeg;base64,SUQz')

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.sarvam.ai/text-to-speech')
    expect(init.headers).toMatchObject({ 'api-subscription-key': 'test-key' })
    expect(JSON.parse(init.body as string)).toEqual({
      text: 'फिर से बोलिए।',
      model: 'bulbul:v4-flash',
      language_code: 'hi-IN',
      speaker: 'aparna_hi_customer',
      output_audio_codec: 'mp3',
    })
  })

  it.each([
    ['an error status', () => new Response('{}', { status: 429 })],
    ['a body that is not JSON', () => new Response('oops')],
    ['no audio', () => Response.json({ audios: [] })],
    [
      'a network failure',
      () => {
        throw new TypeError('network')
      },
    ],
  ])('returns null on %s', async (_name, reply) => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubTts(reply)

    expect(await speak('फिर से बोलिए।', 'hi', 'test-key')).toBeNull()
  })

  it('gives up when Bulbul does not answer in time', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal(
      'fetch',
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          const signal = init.signal as AbortSignal
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )

    expect(await speak('फिर से बोलिए।', 'hi', 'test-key', 5)).toBeNull()
  })
})
