import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

const deviceId = '3f2b8c1a-9d4e-4f6a-8b21-5c7d9e0a1b2c'
const valid = { lessonId: 'destination', turnId: 't1', attempt: '1', deviceId }

function fakeDb(run: () => Promise<unknown> = async () => ({})) {
  // Only the attempt log is watched here; the day's usage count is tested on its own.
  const bind = vi.fn((..._values: unknown[]) => ({ run }))
  const prepare = vi.fn((_sql: string) => ({ bind }))
  const count = { run: async () => ({}), bind: () => ({ first: async () => ({ count: 1 }) }) }
  return {
    prepare,
    bind,
    d1: { prepare: (sql: string) => (sql.includes('usage') ? count : prepare(sql)) },
  }
}

function post(db: ReturnType<typeof fakeDb>, fields: Record<string, string>) {
  const body = new FormData()
  body.append('audio', new File(['a'], 'reply.webm'))
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  return app.request('/api/turn', { method: 'POST', body }, { SARVAM_API_KEY: 'test-key', DB: db.d1 })
}

beforeEach(() => {
  const content = JSON.stringify({ verdict: 'retry', feedbackHi: 'फिर से बोलिए।' })
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.includes('text-to-speech')) return Response.json({ audios: ['SUQz'] })
    if (url.includes('speech-to-text')) return Response.json({ transcript: 'हो' })
    return Response.json({ choices: [{ message: { content } }] })
  })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('attempt logging', () => {
  it('stores the device, lesson, turn, attempt and verdict', async () => {
    const db = fakeDb()

    const res = await post(db, valid)

    expect(res.status).toBe(200)
    expect(db.prepare.mock.calls[0][0]).toContain('INSERT INTO attempts')
    expect(db.bind).toHaveBeenCalledExactlyOnceWith(deviceId, 'destination', 't1', 1, 'retry')
  })

  it.each([
    ['there is no device id', { deviceId: '' }],
    ['the device id is not a random UUID', { deviceId: 'Ramesh Patil' }],
    ['the attempt is not a small number', { attempt: 'first' }],
  ])('stores nothing when %s', async (_case, change) => {
    const db = fakeDb()

    const res = await post(db, { ...valid, ...change })

    expect(res.status).toBe(200)
    expect(db.prepare).not.toHaveBeenCalled()
  })

  it.each([
    ['lesson', { lessonId: 'Ramesh Patil' }],
    ['turn', { turnId: 'call me on 98' }],
  ])('stores nothing when the %s id is free text', async (_name, change) => {
    const db = fakeDb()

    const res = await post(db, { ...valid, ...change })

    expect(res.status).toBe(400)
    expect(db.prepare).not.toHaveBeenCalled()
  })

  it('still answers the turn when the database fails', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = fakeDb(async () => {
      throw new Error('D1 is down')
    })

    const res = await post(db, valid)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ transcript: 'हो' })
    expect(log).toHaveBeenCalledExactlyOnceWith('attempt log failed')
  })
})
