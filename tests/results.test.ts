import { describe, expect, it, vi } from 'vitest'
import app from '../worker/index'

function fakeDb(rows: object[], drivers = 0) {
  const prepare = vi.fn((_sql: string) => ({
    all: async () => ({ results: rows }),
    first: async () => ({ drivers }),
  }))
  return { prepare }
}

const get = (db: ReturnType<typeof fakeDb>) => app.request('/api/results', {}, { DB: db })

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
})
