import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '../wrangler.jsonc?raw'
import migration from '../migrations/0003_usage.sql?raw'
import app from '../worker/index'
import { callerKey, underDailyCap } from '../worker/usage'

// Counts like the real table: one row per day, route and caller. The total has no caller.
function fakeDb(start = 0) {
  const counts = new Map<string, number>()
  const attempts: unknown[][] = []
  const prepare = vi.fn((sql: string) => ({
    run: async () => ({}),
    bind: (...values: unknown[]) => ({
      first: async () => {
        const key = `${values[0]}|${values[1]}`
        const count = (counts.get(key) ?? (values[1] === '' ? start : 0)) + 1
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

const asD1 = (db: ReturnType<typeof fakeDb>) => db as unknown as D1Database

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
  it('lets calls through up to the total and no further', async () => {
    const db = fakeDb()
    const call = (caller: string) =>
      underDailyCap(asD1(db), 'turn', { total: 2, each: 9 }, caller)

    expect([await call('a'), await call('b'), await call('c')]).toEqual([true, true, false])
  })

  it('stops one caller at its share and leaves the total for the others', async () => {
    const db = fakeDb()
    const call = (caller: string) =>
      underDailyCap(asD1(db), 'turn', { total: 3, each: 2 }, caller)

    expect([await call('a'), await call('a'), await call('a'), await call('a')]).toEqual([
      true,
      true,
      false,
      false,
    ])
    expect(db.counts.get('turn|')).toBe(2)
    expect(await call('b')).toBe(true)
  })

  it('clears earlier days when a new total starts', async () => {
    const db = fakeDb()

    await underDailyCap(asD1(db), 'turn', { total: 9, each: 9 }, 'a')

    expect(db.prepare.mock.calls.map(([sql]) => sql)).toContain(
      "DELETE FROM usage WHERE day < date('now')",
    )
  })

  it('lets calls through when the count cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const broken = {
      prepare: () => {
        throw new Error('down')
      },
    }

    expect(await underDailyCap(broken as unknown as D1Database, 'turn', { total: 1, each: 1 }, 'a')).toBe(true)
    expect(await underDailyCap(undefined, 'turn', { total: 1, each: 1 }, 'a')).toBe(true)
  })

  it('has its table, with no address or device column', () => {
    expect(migration).toMatch(/CREATE TABLE usage/)
    expect(migration).toMatch(/PRIMARY KEY \(day, route, caller\)/)
    expect(migration).not.toMatch(/\b(ip|address|device_id)\s+TEXT/i)
  })
})

describe('callerKey', () => {
  const key = (ip: string, day = '2026-12-29') => callerKey(ip, day, 'secret')

  it('does not hold the address, and changes every day', async () => {
    const today = await key('203.0.113.7')

    expect(today).toMatch(/^[0-9a-f]{32}$/)
    expect(today).toBe(await key('203.0.113.7'))
    expect(today).not.toBe(await key('203.0.113.8'))
    expect(today).not.toBe(await key('203.0.113.7', '2026-12-30'))
    expect(today).not.toBe(await callerKey('203.0.113.7', '2026-12-29', 'another'))
  })

  it('counts a whole IPv6 network as one caller', async () => {
    const one = await key('2401:4900:1c5a:9a2b:1111:2222:3333:4444')

    expect(await key('2401:4900:1c5a:9a2b::1')).toBe(one)
    expect(await key('2401:4900:1c5a:9a2c::1')).not.toBe(one)
    expect(await key('2001:db8::1')).toBe(await key('2001:0db8:0000:0000:ffff::2'))
  })
})

describe.each([
  ['/api/turn', 'DAILY_TURNS', 'CALLER_TURNS'],
  ['/api/say', 'DAILY_SAYS', 'CALLER_SAYS'],
])('the daily cap on %s', (path, name, each) => {
  it('stops one caller who has used its share', async () => {
    const fetchMock = stubSarvam()
    const db = fakeDb()
    const env = { DB: db, [name]: 9, [each]: 1 }

    await post(path, env)
    fetchMock.mockClear()
    const res = await post(path, env)

    expect(res.status).toBe(429)
    expect(await res.json()).toMatchObject({ error: { code: 'daily_limit' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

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

  it('has both limits set in the Worker config', () => {
    expect(config).toMatch(new RegExp(`"${name}": \\d+`))
    expect(config).toMatch(new RegExp(`"${each}": \\d+`))
  })
})

describe('the daily cap on /api/read', () => {
  const read = (env: object, type = 'image/jpeg') => {
    const body = new FormData()
    body.append('photo', new File(['a'], 'board.jpg', { type }))
    return app.request('/api/read', { method: 'POST', body }, { SARVAM_API_KEY: 'test-key', ...env })
  }

  it.each([
    ['the total is used up', 5, { DAILY_READS: 5 }],
    ['the caller has used its share', 0, { CALLER_READS: 0 }],
  ])('stops before calling Sarvam once %s', async (_when, used, limits) => {
    const fetchMock = stubSarvam()

    const res = await read({ DB: fakeDb(used), ...limits })

    expect(res.status).toBe(429)
    expect(await res.json()).toMatchObject({ error: { code: 'daily_limit' } })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('does not count a file that is refused anyway', async () => {
    const db = fakeDb()

    expect((await read({ DB: db }, 'application/pdf')).status).toBe(400)
    expect(db.counts.size).toBe(0)
  })

  it('has both limits set in the Worker config', () => {
    expect(config).toMatch(/"DAILY_READS": \d+/)
    expect(config).toMatch(/"CALLER_READS": \d+/)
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
