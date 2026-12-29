// @ts-expect-error The Worker's types have no Node; only this test uses its SQLite.
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import app from '../worker/index'
import usage from '../migrations/0003_usage.sql?raw'
import groups from '../migrations/0004_groups.sql?raw'

// The real SQL runs against SQLite in memory, built from the migrations.
let sqlite: any

const db = {
  prepare(sql: string) {
    let values: unknown[] = []
    const statement = {
      bind: (...next: unknown[]) => ((values = next), statement),
      run: async () => sqlite.prepare(sql).run(...(values as never[])),
      first: async () => sqlite.prepare(sql).get(...(values as never[])) ?? null,
    }
    return statement
  },
}

beforeEach(() => {
  sqlite = new DatabaseSync(':memory:')
  sqlite.exec(usage + groups)
})

const env = () => ({ DB: db, SARVAM_API_KEY: 'test-key' })
const driver = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

const join = (change: object = {}) =>
  app.request(
    '/api/group',
    { method: 'POST', body: JSON.stringify({ code: 'THANE1', deviceId: driver(1), said: 4, ...change }) },
    env(),
  )

describe('/api/group', () => {
  it('adds up the group without saying who did what', async () => {
    await join()
    const res = await join({ deviceId: driver(2), said: 7 })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ drivers: 2, said: 11 })
  })

  it('counts a driver once, with their latest number', async () => {
    await join()

    expect(await (await join({ said: 9 })).json()).toEqual({ drivers: 1, said: 9 })
  })

  it('shows a leader the totals for a code', async () => {
    await join()

    const res = await app.request('/api/group?code=THANE1', {}, env())

    expect(await res.json()).toEqual({ drivers: 1, said: 4 })
  })

  it.each([
    { code: 'ab' },
    { code: 'राजू पाटील' },
    { deviceId: 'raju' },
    { said: -1 },
    { said: 100000 },
    { said: '4' },
  ])('stores nothing for %j', async (change) => {
    expect((await join(change)).status).toBe(400)
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM group_progress').get()).toEqual({ n: 0 })
  })

  it('has no columns for a name', () => {
    const columns = sqlite.prepare('PRAGMA table_info(group_progress)').all()

    expect(columns.map((column: { name: string }) => column.name)).toEqual(['code', 'device_id', 'said', 'updated_at'])
  })
})
