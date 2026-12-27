import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'
import migration from '../migrations/0002_reports.sql?raw'

const valid = {
  lessonId: 'destination',
  turnId: 't1',
  attempt: 2,
  verdict: 'retry',
  deviceId: '3f2b8c1a-9d4e-4f6a-8b21-5c7d9e0a1b2c',
}

function fakeDb(run: () => Promise<unknown> = async () => ({})) {
  const bind = vi.fn((..._values: unknown[]) => ({ run }))
  const prepare = vi.fn((_sql: string) => ({ bind }))
  return { prepare, bind }
}

function post(body: unknown, db = fakeDb(), env: object = {}) {
  return app.request(
    '/api/report',
    { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) },
    { DB: db, ...env },
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('POST /api/report', () => {
  it('stores the judged attempt and nothing else that was sent', async () => {
    const db = fakeDb()

    const res = await post({ ...valid, transcript: 'माझं नाव रमेश' }, db)

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(db.bind).toHaveBeenCalledExactlyOnceWith(valid.deviceId, 'destination', 't1', 2, 'retry')
  })

  it('takes one report per device, line and attempt', async () => {
    const db = fakeDb()

    await post(valid, db)

    expect(db.prepare.mock.calls[0][0]).toContain('INSERT OR IGNORE INTO reports')
    expect(migration).toContain('UNIQUE (device_id, lesson_id, turn_id, attempt)')
  })

  it.each([
    ['is not JSON', 'oops'],
    ['is null', 'null'],
    ['has no device id', { ...valid, deviceId: undefined }],
    ['has a device id that is not a random UUID', { ...valid, deviceId: 'Ramesh Patil' }],
    ['has an attempt that is not a small number', { ...valid, attempt: 100 }],
    ['has another verdict', { ...valid, verdict: 'maybe' }],
  ])('refuses a body that %s', async (_case, body) => {
    const db = fakeDb()

    const res = await post(body, db)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: { code: 'bad_request' } })
    expect(db.prepare).not.toHaveBeenCalled()
  })

  it.each([
    ['lesson', { lessonId: 'airport' }],
    ['turn', { turnId: 't99' }],
  ])('refuses an unknown %s', async (_name, change) => {
    const db = fakeDb()

    const res = await post({ ...valid, ...change }, db)

    expect(await res.json()).toMatchObject({ error: { code: 'unknown_turn' } })
    expect(db.prepare).not.toHaveBeenCalled()
  })

  it('refuses a large body', async () => {
    const res = await post({ ...valid, extra: 'x'.repeat(2000) })

    expect(res.status).toBe(413)
  })

  it('has its own rate limit, apart from the turns', async () => {
    const limit = vi.fn(async (_options: { key: string }) => ({ success: false }))
    const db = fakeDb()

    const res = await post(valid, db, { TURN_LIMITER: { limit } })

    expect(res.status).toBe(429)
    expect(limit).toHaveBeenCalledWith({ key: 'report:unknown' })
    expect(db.prepare).not.toHaveBeenCalled()
  })

  it('says it failed when the report could not be saved', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = fakeDb(async () => {
      throw new Error('D1 is down')
    })

    const res = await post(valid, db)

    expect(res.status).toBe(500)
  })
})
