import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'
import { transcribe } from '../worker/sarvam'

const env = { SARVAM_API_KEY: 'test-key' }
const fields = ['audio', 'lessonId', 'turnId', 'attempt']

function form(omit?: string, size = 4) {
  const body = new FormData()
  const values: Record<string, string | File> = {
    audio: new File([new Uint8Array(size)], 'reply.webm', { type: 'audio/webm' }),
    lessonId: 'destination',
    turnId: 't1',
    attempt: '1',
  }
  for (const [name, value] of Object.entries(values)) {
    if (name !== omit) body.append(name, value)
  }
  return body
}

const post = (body: FormData | string) =>
  app.request('/api/turn', { method: 'POST', body }, env)

function stubSarvam(reply: () => Response) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => reply())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('POST /api/turn', () => {
  it('returns the transcript with stub values', async () => {
    const fetchMock = stubSarvam(() => Response.json({ transcript: 'कुठे जायचं' }))

    const res = await post(form())

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      transcript: 'कुठे जायचं',
      verdict: 'retry',
      feedbackHi: '',
      sayThis: '',
      feedbackAudio: null,
    })
    const [url, init] = fetchMock.mock.calls[0]
    const sent = init.body as FormData
    expect(url).toBe('https://api.sarvam.ai/speech-to-text')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'api-subscription-key': 'test-key' })
    expect(sent.get('model')).toBe('saaras:v4')
    expect(sent.get('mode')).toBe('transcribe')
    expect(sent.get('language_code')).toBe('mr-IN')
    expect((sent.get('file') as File).name).toBe('reply.webm')
    expect((sent.get('file') as File).size).toBe(4)
  })

  it.each(fields)('rejects a request without %s', async (field) => {
    const fetchMock = stubSarvam(() => Response.json({ transcript: 'x' }))

    const res = await post(form(field))

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'bad_request' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects a body that is not valid multipart', async () => {
    const res = await app.request(
      '/api/turn',
      {
        method: 'POST',
        body: 'junk',
        headers: { 'content-type': 'multipart/form-data; boundary=x' },
      },
      env,
    )

    expect(res.status).toBe(400)
  })

  it('rejects audio over 1 MB', async () => {
    const fetchMock = stubSarvam(() => Response.json({ transcript: 'x' }))

    const res = await post(form(undefined, 1024 * 1024 + 1))

    expect(res.status).toBe(413)
    expect(await res.json()).toMatchObject({ error: { code: 'too_large' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['an error status', () => Response.json({ error: {} }, { status: 429 })],
    ['a body that is not JSON', () => new Response('oops')],
    ['no transcript', () => Response.json({})],
    [
      'a network failure',
      () => {
        throw new TypeError('network')
      },
    ],
  ])('answers 502 when Sarvam returns %s', async (_name, reply) => {
    stubSarvam(reply)

    const res = await post(form())

    expect(res.status).toBe(502)
    expect(await res.json()).toEqual({
      error: { code: 'stt_failed', message: 'Could not transcribe the audio' },
    })
  })

  it('answers 504 when Sarvam times out', async () => {
    stubSarvam(() => {
      throw new DOMException('timed out', 'TimeoutError')
    })

    const res = await post(form())

    expect(res.status).toBe(504)
    expect(await res.json()).toMatchObject({ error: { code: 'stt_timeout' } })
  })
})

describe('transcribe', () => {
  it('gives up when Sarvam does not answer in time', async () => {
    vi.stubGlobal(
      'fetch',
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          const signal = init.signal as AbortSignal
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )
    const audio = new File(['a'], 'reply.webm')

    await expect(transcribe(audio, 'test-key', 5)).rejects.toMatchObject({
      reason: 'timeout',
    })
  }, 1000)
})
