import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

const judgement = { verdict: 'pass', feedbackHi: 'बढ़िया जवाब।', sayThis: 'हो, बसा.' }

function stubSarvam(
  chat = () => Response.json({ choices: [{ message: { content: JSON.stringify(judgement) } }] }),
  speech = () => Response.json({ audios: ['SUQz'] }),
) {
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.includes('speech-to-text')) return Response.json({ transcript: 'हो बसा' })
    if (url.includes('text-to-speech')) return speech()
    return chat()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function post(fields: Record<string, string> = {}) {
  const bind = vi.fn((..._values: unknown[]) => ({ run: async () => ({}) }))
  const count = { run: async () => ({}), bind: () => ({ first: async () => ({ count: 1 }) }) }
  const prepare = (sql: string) => (sql.includes('usage') ? count : { bind })
  const env = { SARVAM_API_KEY: 'test-key', DB: { prepare } }
  const body = new FormData()
  body.append('audio', new File(['a'], 'reply.webm'))
  const all = { lessonId: 'destination', turnId: 't1', attempt: '1', ...fields }
  for (const [name, value] of Object.entries(all)) body.append(name, value)
  const response = app.request('/api/turn', { method: 'POST', body }, env)
  return { response, bind }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('POST /api/turn with the judge', () => {
  it('judges the transcript against the lesson turn', async () => {
    const fetchMock = stubSarvam()

    const res = await post().response

    expect(await res.json()).toEqual({
      transcript: 'हो बसा',
      ...judgement,
      sayThis: 'हो, रिकामी आहे. बसा.',
      feedbackAudio: 'data:audio/mpeg;base64,SUQz',
    })
    const prompt = fetchMock.mock.calls[1][1].body as string
    expect(prompt).toContain('दादा, रिक्षा रिकामी आहे का?')
    expect(prompt).toContain('हो बसा')
  })

  it('logs the verdict from the judge', async () => {
    stubSarvam()

    const { response, bind } = post({ deviceId: '3f2b8c1a-9d4e-4f6a-8b21-5c7d9e0a1b2c' })
    await response

    expect(bind.mock.calls[0]?.at(-1)).toBe('pass')
  })

  it.each([
    ['lesson', { lessonId: 'airport' }],
    ['turn', { turnId: 't99' }],
  ])('rejects an unknown %s before calling Sarvam', async (_name, fields) => {
    const fetchMock = stubSarvam()

    const res = await post(fields).response

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'unknown_turn' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('still answers with the stored example when the judge fails', async () => {
    stubSarvam(() => new Response('{}', { status: 503 }))

    const res = await post().response

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      transcript: 'हो बसा',
      verdict: 'retry',
      sayThis: 'हो, रिकामी आहे. बसा.',
    })
  })

  it('speaks the Hindi correction', async () => {
    const fetchMock = stubSarvam()

    await post().response

    const speech = fetchMock.mock.calls.find(([url]) => url.includes('text-to-speech'))
    expect(JSON.parse(speech?.[1].body as string).text).toBe(judgement.feedbackHi)
  })

  it('keeps the text when speech fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubSarvam(undefined, () => new Response('{}', { status: 503 }))

    const res = await post().response

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      verdict: 'pass',
      feedbackHi: judgement.feedbackHi,
      feedbackAudio: null,
    })
  })
})
