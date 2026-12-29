import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendReport, sendSay, sendTurn } from './api'

const reply = {
  transcript: 'हो, बसा',
  verdict: 'pass',
  feedbackHi: 'सही जवाब',
  sayThis: '',
  feedbackAudio: null,
}
const turn = { lessonId: 'destination', turnId: 't1', attempt: 2 }
const id = '3f2b8c1e-5a4d-4e6f-8b7a-9c0d1e2f3a4b'

function mockApi(respond: () => Response) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => respond())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('sendTurn', () => {
  it.each([
    ['Android Chrome', 'audio/webm', 'reply.webm'],
    ['iPhone Safari', 'audio/mp4', 'reply.mp4'],
  ])('sends a recording from %s', async (_name, type, fileName) => {
    const fetchMock = mockApi(() => Response.json(reply))

    expect(await sendTurn({ ...turn, audio: new Blob(['sound'], { type }) })).toEqual(reply)

    const [url, init] = fetchMock.mock.calls[0]
    const form = init.body as FormData
    const file = form.get('audio') as File
    expect(url).toBe('/api/turn')
    expect(init.method).toBe('POST')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(file.name).toBe(fileName)
    expect(file.type).toBe(type)
    expect(form.get('lessonId')).toBe('destination')
    expect(form.get('turnId')).toBe('t1')
    expect(form.get('attempt')).toBe('2')
  })

  it('sends the saved device id with each turn', async () => {
    vi.stubGlobal('localStorage', { getItem: () => id })
    const fetchMock = mockApi(() => Response.json(reply))

    await sendTurn({ ...turn, audio: new Blob(['x']) })

    expect((fetchMock.mock.calls[0][1].body as FormData).get('deviceId')).toBe(id)
  })

  it('still sends the turn when there is no device id', async () => {
    vi.stubGlobal('localStorage', undefined)
    const fetchMock = mockApi(() => Response.json(reply))

    expect(await sendTurn({ ...turn, audio: new Blob(['x']) })).toEqual(reply)
    expect((fetchMock.mock.calls[0][1].body as FormData).has('deviceId')).toBe(false)
  })

  it.each([
    [
      'the API error code',
      () => Response.json({ error: { code: 'stt_timeout', message: 'x' } }, { status: 504 }),
      'stt_timeout',
    ],
    ['an error page', () => new Response('<html>', { status: 500 }), 'unknown'],
    ['an error without a code', () => Response.json({ message: 'x' }, { status: 500 }), 'unknown'],
    [
      'no connection',
      () => {
        throw new TypeError('Failed to fetch')
      },
      'network',
    ],
    [
      'a request that takes too long',
      () => {
        throw new DOMException('signal timed out', 'TimeoutError')
      },
      'timeout',
    ],
    [
      'a reply that stops halfway',
      () =>
        new Response(
          new ReadableStream({
            start: (body) => body.error(new DOMException('signal timed out', 'TimeoutError')),
          }),
        ),
      'timeout',
    ],
  ])('reports %s', async (_name, respond, code) => {
    mockApi(respond)

    await expect(sendTurn({ ...turn, audio: new Blob(['x']) })).rejects.toMatchObject({ code })
  })
})

describe('sendSay', () => {
  it('sends the recording, without the device id', async () => {
    vi.stubGlobal('localStorage', { getItem: () => id })
    const said = { heard: 'मीटर से चलेंगे।', marathi: 'मीटरने जाऊया.', audio: null }
    const fetchMock = mockApi(() => Response.json(said))

    expect(await sendSay(new Blob(['sound'], { type: 'audio/mp4' }))).toEqual(said)

    const [url, init] = fetchMock.mock.calls[0]
    const form = init.body as FormData
    expect(url).toBe('/api/say')
    expect([...form.keys()]).toEqual(['stream', 'audio'])
    expect((form.get('audio') as File).name).toBe('reply.mp4')
  })

  it('fails with the API error code', async () => {
    mockApi(() => Response.json({ error: { code: 'not_heard', message: 'x' } }, { status: 422 }))

    await expect(sendSay(new Blob(['x']))).rejects.toMatchObject({ code: 'not_heard' })
  })
})

describe('sendReport', () => {
  const report = { ...turn, verdict: 'retry', deviceId: id } as const

  it('sends which verdict was wrong, and nothing else', async () => {
    const fetchMock = mockApi(() => Response.json({ ok: true }))

    await sendReport(report)

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/report')
    expect(init.method).toBe('POST')
    expect(init.headers).toEqual({ 'content-type': 'application/json' })
    expect(init.signal).toBeInstanceOf(AbortSignal)
    expect(JSON.parse(init.body as string)).toEqual({
      lessonId: 'destination',
      turnId: 't1',
      attempt: 2,
      verdict: 'retry',
      deviceId: id,
    })
  })

  it.each([
    [
      'too many reports',
      () => Response.json({ error: { code: 'rate_limited', message: 'x' } }, { status: 429 }),
      'rate_limited',
    ],
    [
      'a report that takes too long',
      () => {
        throw new DOMException('signal timed out', 'TimeoutError')
      },
      'timeout',
    ],
  ])('fails on %s', async (_name, respond, code) => {
    mockApi(respond)

    await expect(sendReport(report)).rejects.toMatchObject({ code })
  })
})
