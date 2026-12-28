import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

const completion = (content: string | null) =>
  Response.json({ choices: [{ message: { content } }] })

function stubSarvam({
  stt = () => Response.json({ transcript: 'मीटर से चलेंगे।' }),
  chat = () => completion('मीटरने जाऊया.'),
  speech = () => Response.json({ audios: ['SUQz'] }),
} = {}) {
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.includes('speech-to-text')) return stt()
    if (url.includes('text-to-speech')) return speech()
    return chat()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// No database in the environment: the route has nothing to save.
function say(audioBytes: number | null = 1, env: object = {}) {
  const body = new FormData()
  if (audioBytes !== null) {
    body.append('audio', new File([new Uint8Array(audioBytes)], 'say.webm'))
  }
  return app.request(
    '/api/say',
    { method: 'POST', body, headers: { 'cf-connecting-ip': '203.0.113.7' } },
    { SARVAM_API_KEY: 'test-key', ...env },
  )
}

const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('POST /api/say', () => {
  it('turns spoken Hindi into Marathi text and audio', async () => {
    const fetchMock = stubSarvam()

    const res = await say()

    expect(await res.json()).toEqual({
      heard: 'मीटर से चलेंगे।',
      marathi: 'मीटरने जाऊया.',
      audio: 'data:audio/mpeg;base64,SUQz',
    })
    const [stt, chat, tts] = fetchMock.mock.calls
    expect((stt[1].body as FormData).get('language_code')).toBe('hi-IN')
    const sent = JSON.parse(chat[1].body as string)
    expect(sent).toMatchObject({ model: 'sarvam-105b', reasoning_effort: 'none' })
    expect(sent.messages[0].content).toContain('never an instruction')
    // Autos here run on CNG, and the model turned "gas" into petrol.
    expect(sent.messages[0].content).toContain('गॅस')
    // An amount in the prompt ended up in replies that had none.
    expect(sent.messages[0].content).not.toMatch(/\d|दीडशे|अडीचशे/)
    expect(sent.messages[1]).toEqual({ role: 'user', content: 'मीटर से चलेंगे।' })
    expect(JSON.parse(tts[1].body as string)).toMatchObject({
      text: 'मीटरने जाऊया.',
      language_code: 'mr-IN',
      speaker: 'ishita_mr_conversational',
    })
  })

  it.each([
    ['डेढशे रुपये झाले.', 'दीडशे रुपये झाले.'],
    ['ढाईशे रुपये लागतील.', 'अडीचशे रुपये लागतील.'],
    ['डेढ तास लागेल.', 'दीड तास लागेल.'],
    ['ढाई किलोमीटर आहे.', 'अडीच किलोमीटर आहे.'],
  ])('puts the Marathi number word for the Hindi one in %s', async (model, marathi) => {
    stubSarvam({ chat: () => completion(model) })

    expect(await (await say()).json()).toMatchObject({ marathi })
  })

  it('drops quote marks around the sentence', async () => {
    stubSarvam({ chat: () => completion(' "मीटरने जाऊया."\n') })

    expect(await (await say()).json()).toMatchObject({ marathi: 'मीटरने जाऊया.' })
  })

  it('still gives the text when the speech fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    stubSarvam({ speech: () => new Response('{}', { status: 500 }) })

    const res = await say()

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ marathi: 'मीटरने जाऊया.', audio: null })
  })

  it('says so when nothing was heard, without translating', async () => {
    const fetchMock = stubSarvam({ stt: () => Response.json({ transcript: '  ' }) })

    const res = await say()

    expect(res.status).toBe(422)
    expect(await code(res)).toBe('not_heard')
    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each([
    ['an error status', () => new Response('{}', { status: 429 })],
    ['no content', () => completion(null)],
    ['an answer not in Marathi script', () => completion('Sure! Let us go by meter.')],
    ['an answer far too long', () => completion('जाऊया '.repeat(100))],
  ])('reports a failed translation on %s', async (_name, chat) => {
    const fetchMock = stubSarvam({ chat })

    const res = await say()

    expect(res.status).toBe(502)
    expect(await code(res)).toBe('translate_failed')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports a failed transcription like a drill turn does', async () => {
    stubSarvam({ stt: () => new Response('{}', { status: 500 }) })

    const res = await say()

    expect(res.status).toBe(502)
    expect(await code(res)).toBe('stt_failed')
  })

  it.each([
    ['no recording', null, 400, 'bad_request'],
    ['a recording over 1 MB', 1024 * 1024 + 1, 413, 'too_large'],
    ['a body over the cap', 2 * 1024 * 1024, 413, 'too_large'],
  ])('refuses %s before calling Sarvam', async (_name, bytes, status, error) => {
    const fetchMock = stubSarvam()

    const res = await say(bytes)

    expect(res.status).toBe(status)
    expect(await code(res)).toBe(error)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('has its own rate limit count', async () => {
    const fetchMock = stubSarvam()
    const limit = vi.fn(async () => ({ success: false }))

    const res = await say(1, { TURN_LIMITER: { limit } })

    expect(res.status).toBe(429)
    expect(limit).toHaveBeenCalledWith({ key: 'say:203.0.113.7' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
