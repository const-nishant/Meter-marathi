import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '../wrangler.jsonc?raw'
import migration from '../migrations/0003_usage.sql?raw'
import app from '../worker/index'
import { underDailyCap } from '../worker/usage'

// Counts like the real table: one row per day and route.
function fakeDb(start = 0) {
  const counts = new Map<string, number>()
  const attempts: unknown[][] = []
  const prepare = vi.fn((sql: string) => ({
    bind: (...values: unknown[]) => ({
      first: async () => {
        const key = String(values[0])
        const count = (counts.get(key) ?? start) + 1
        counts.set(key, count)
        return { count }
      },
      run: async () => {
        if (sql.includes('attempts')) attempts.push(values)
        return {}
      },
    }),
  }))
  return { prepare, counts, attempts }
}

function stubSarvam(chat = () => Response.json({ choices: [{ message: { content: 'x' } }] })) {
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.includes('speech-to-text')) return Response.json({ transcript: 'हो बसा' })
    if (url.includes('text-to-speech')) return Response.json({ audios: ['SUQz'] })
    return chat()
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function post(path: string, env: object, audio = true) {
  const body = new FormData()
  if (audio) body.append('audio', new File(['a'], 'reply.webm'))
  for (const [name, value] of Object.entries({
    lessonId: 'destination',
    turnId: 't1',
    attempt: '1',
    deviceId: '1b4e28ba-2fa1-41d2-883f-0016d3cca427',
  }))
    body.append(name, value)
  return app.request(path, { method: 'POST', body }, { SARVAM_API_KEY: 'test-key', ...env })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('underDailyCap', () => {
  it('lets calls through up to the limit and no further', async () => {
    const db = fakeDb()
    const call = () => underDailyCap(db as unknown as D1Database, 'turn', 2)

    expect([await call(), await call(), await call()]).toEqual([true, true, false])
  })

  it('lets calls through when the count cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = {
      prepare: () => {
        throw new Error('down')
      },
    }

    expect(await underDailyCap(broken as unknown as D1Database, 'turn', 1)).toBe(true)
    expect(await underDailyCap(undefined, 'turn', 1)).toBe(true)
  })

  it('has its table, with no address or device in it', () => {
    expect(migration).toMatch(/CREATE TABLE usage/)
    expect(migration).not.toMatch(/ip|device/i)
  })
})

describe.each([
  ['/api/turn', 'DAILY_TURNS'],
  ['/api/say', 'DAILY_SAYS'],
])('the daily cap on %s', (path, name) => {
  it('stops before calling Sarvam once the day is used up', async () => {
    const fetchMock = stubSarvam()

    const res = await post(path, { DB: fakeDb(5), [name]: 5 })

    expect(res.status).toBe(429)
    expect(await res.json()).toMatchObject({ error: { code: 'daily_limit' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not count a request that is refused anyway', async () => {
    const db = fakeDb()

    const res = await post(path, { DB: db }, false)

    expect(res.status).toBe(400)
    expect(db.counts.size).toBe(0)
  })

  it('has a limit set in the Worker config', () => {
    expect(config).toMatch(new RegExp(`"${name}": \\d+`))
  })
})

describe('the attempt log', () => {
  it('leaves out a reply the judge could not check', async () => {
    stubSarvam(() => new Response('{}', { status: 429 }))
    const db = fakeDb()

    const res = await post('/api/turn', { DB: db })

    expect(res.status).toBe(200)
    expect(db.attempts).toEqual([])
  })
})
