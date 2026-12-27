import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

function fakeDb(rows: object[], drivers = 0) {
  const bind = vi.fn((_lines: string) => ({ first: async () => ({ drivers }) }))
  const prepare = vi.fn((_sql: string) => ({ all: async () => ({ results: rows }), bind }))
  return { prepare, bind }
}

const get = (db: ReturnType<typeof fakeDb>, env: object = {}) =>
  app.request('/api/results', {}, { DB: db, ...env })

// The page is kept for a while, so each test starts an hour after the last one.
let now = 0
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime((now += 3_600_000))
})
afterEach(() => vi.useRealTimers())

const rows = [{ lesson_id: 'destination', turn_id: 't1', tries: 1, passes: 1 }]

describe('GET /api/results', () => {
  it('shows tries and passes for each passenger line', async () => {
    const res = await get(fakeDb([{ lesson_id: 'destination', turn_id: 't1', tries: 8, passes: 6 }], 2))
    const page = await res.text()

    expect(res.headers.get('content-type')).toContain('text/html')
    expect(page).toContain('2 drivers, 8 tries, 6 passed')
    expect(page).toContain('दादा, रिक्षा रिकामी आहे का?')
    expect(page).toContain('<td>8</td><td>6</td><td>75%</td>')
  })

  it('reads totals only, never device ids', async () => {
    const db = fakeDb([])

    await get(db)

    for (const [sql] of db.prepare.mock.calls) {
      expect(sql).not.toMatch(/SELECT\s+(\*|device_id)/i)
    }
  })

  it('says so when nothing is logged yet', async () => {
    const page = await (await get(fakeDb([]))).text()

    expect(page).toContain('No replies logged yet')
    expect(page).not.toContain('<table')
  })

  it('leaves out rows for lines that are not in any lesson', async () => {
    const page = await (
      await get(fakeDb([{ lesson_id: 'old', turn_id: 't9', tries: 3, passes: 3 }], 1))
    ).text()

    expect(page).toContain('No replies logged yet')
  })

  it('says 1 driver, and counts only drivers of lines in the lessons', async () => {
    const db = fakeDb([...rows, { lesson_id: 'old', turn_id: 't9', tries: 3, passes: 3 }], 1)

    const page = await (await get(db)).text()

    expect(page).toContain('1 driver, 1 tries, 1 passed')
    expect(JSON.parse(db.bind.mock.calls[0][0])).toEqual(['destination/t1'])
  })

  it('reads the table once a minute however often the page is opened', async () => {
    const db = fakeDb(rows, 1)

    await get(db)
    const queries = db.prepare.mock.calls.length
    vi.advanceTimersByTime(59_000)
    await get(db)
    expect(db.prepare).toHaveBeenCalledTimes(queries)

    vi.advanceTimersByTime(2_000)
    await get(db)
    expect(db.prepare).toHaveBeenCalledTimes(queries * 2)
  })

  it('has its own rate limit', async () => {
    const limit = vi.fn(async (_options: { key: string }) => ({ success: false }))
    const db = fakeDb(rows)

    const res = await get(db, { TURN_LIMITER: { limit } })

    expect(res.status).toBe(429)
    expect(limit).toHaveBeenCalledWith({ key: 'results:unknown' })
    expect(db.prepare).not.toHaveBeenCalled()
  })
})
