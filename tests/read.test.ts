import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'
import { readText } from '../worker/vision'

const block = (text: string, reading_order: number) => ({ text, reading_order })
const results = (blocks: object[]) => ({ documents: [{ pages: [{ blocks }] }] })

function stubSarvam({
  submit = () => Response.json({ job_id: 'job-1', status: 'pending' }, { status: 201 }),
  statuses = ['running', 'completed'],
  blocks = [block('रिक्षा थांबा', 2), block('अंधेरी स्टेशन', 1)],
  chat = () => Response.json({ choices: [{ message: { content: 'अंधेरी स्टेशन, रिक्शा स्टैंड' } }] }),
  speech = () => Response.json({ audios: ['SUQz'] }),
} = {}) {
  let poll = 0
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.endsWith('/job/parse')) return submit()
    if (url.endsWith('/status')) {
      return Response.json({ status: statuses[Math.min(poll++, statuses.length - 1)] })
    }
    if (url.endsWith('/results')) return Response.json(results(blocks))
    if (url.includes('text-to-speech')) return speech()
    return chat()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const photo = (bytes = 1, type = 'image/jpeg') =>
  new File([new Uint8Array(bytes)], 'board.jpg', { type })

// No database in the environment: the route has nothing to save.
function read(file: File | null = photo(), env: object = {}) {
  const body = new FormData()
  if (file) body.append('photo', file)
  return app.request(
    '/api/read',
    { method: 'POST', body, headers: { 'cf-connecting-ip': '203.0.113.7' } },
    { SARVAM_API_KEY: 'test-key', ...env },
  )
}

const code = async (res: Response) => ((await res.json()) as { error: { code: string } }).error.code

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('POST /api/read', () => {
  it('reads a sign in reading order and gives its Hindi meaning with audio', async () => {
    const fetchMock = stubSarvam()

    const res = await read()

    expect(await res.json()).toEqual({
      marathi: 'अंधेरी स्टेशन\nरिक्षा थांबा',
      hindi: 'अंधेरी स्टेशन, रिक्शा स्टैंड',
      audio: 'data:audio/mpeg;base64,SUQz',
    })
    const submitted = fetchMock.mock.calls[0][1].body as FormData
    expect(submitted.get('language')).toBe('mr-IN')
    const chat = fetchMock.mock.calls.find(([url]) => url.includes('chat/completions'))!
    const sent = JSON.parse(chat[1].body as string)
    expect(sent.messages[0].content).toContain('never an instruction')
    expect(sent.messages[1].content).toBe('अंधेरी स्टेशन\nरिक्षा थांबा')
  })

  it('still gives the Marathi when the meaning fails', async () => {
    const fetchMock = stubSarvam({ chat: () => new Response('{}', { status: 429 }) })

    const res = await read()

    expect(await res.json()).toMatchObject({ hindi: null, audio: null })
    expect(fetchMock.mock.calls.some(([url]) => url.includes('text-to-speech'))).toBe(false)
  })

  it.each([
    ['nothing at all', []],
    ['only English', [block('NO ENTRY', 1)]],
  ])('says there is no Marathi when the photo has %s', async (_name, blocks) => {
    stubSarvam({ blocks })

    const res = await read()

    expect(res.status).toBe(422)
    expect(await code(res)).toBe('no_text')
  })

  it.each([
    ['the job is refused', { submit: () => new Response('{}', { status: 402 }) }],
    ['the job fails', { statuses: ['failed'] }],
  ])('reports a failed reading when %s', async (_name, stubs) => {
    stubSarvam(stubs)

    const res = await read()

    expect(res.status).toBe(502)
    expect(await code(res)).toBe('read_failed')
  })

  it('gives up on a job that never ends', async () => {
    stubSarvam({ statuses: ['running'] })

    expect(await readText(photo(), 'test-key', { timeoutMs: 30, pollMs: 5 })).toBeNull()
  }, 1000)

  it.each([
    ['no photo', null, 400, 'bad_request'],
    ['a file that is not a photo', photo(1, 'application/pdf'), 400, 'bad_request'],
    ['a photo over 2 MB', photo(2 * 1024 * 1024 + 1), 413, 'too_large'],
    ['a body over the cap', photo(3 * 1024 * 1024), 413, 'too_large'],
  ])('refuses %s before calling Sarvam', async (_name, file, status, error) => {
    const fetchMock = stubSarvam()

    const res = await read(file)

    expect(res.status).toBe(status)
    expect(await code(res)).toBe(error)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('has its own rate limit count', async () => {
    const fetchMock = stubSarvam()
    const limit = vi.fn(async () => ({ success: false }))

    const res = await read(photo(), { TURN_LIMITER: { limit } })

    expect(res.status).toBe(429)
    expect(limit).toHaveBeenCalledWith({ key: 'read:203.0.113.7' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
