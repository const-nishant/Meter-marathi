import { UUID, matches } from './attempts'

// A stand leader makes up a code and shares it. No names, only counts.
export const CODE = /^[A-Z0-9]{4,8}$/

const MAX_SAID = 1000

const SAVE = `INSERT INTO group_progress (code, device_id, said) VALUES (?, ?, ?)
  ON CONFLICT (code, device_id) DO UPDATE SET said = excluded.said, updated_at = CURRENT_TIMESTAMP`
const TOTALS =
  'SELECT COUNT(*) AS drivers, COALESCE(SUM(said), 0) AS said FROM group_progress WHERE code = ?'

export async function groupTotals(db: D1Database, code: string) {
  return (await db.prepare(TOTALS).bind(code).first<{ drivers: number; said: number }>())!
}

// Null when the request is not of the fixed shape.
export function parseGroup(body: string) {
  let data: Record<string, unknown>
  try {
    data = Object(JSON.parse(body))
  } catch {
    return null
  }
  const { code, deviceId, said } = data

  if (!matches(code, CODE) || !matches(deviceId, UUID)) return null
  if (typeof said !== 'number' || !Number.isInteger(said) || said < 0 || said > MAX_SAID) return null
  return { code: code as string, deviceId: deviceId as string, said }
}

export async function saveGroup(db: D1Database, group: NonNullable<ReturnType<typeof parseGroup>>) {
  await db.prepare(SAVE).bind(group.code, group.deviceId, group.said).run()
  return groupTotals(db, group.code)
}
