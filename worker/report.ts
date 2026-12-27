import { COUNT, UUID, matches } from './attempts'
import { findTurn } from './lessons'

const INSERT =
  'INSERT OR IGNORE INTO reports (device_id, lesson_id, turn_id, attempt, verdict) VALUES (?, ?, ?, ?, ?)'

// "This was wrong": the driver disagrees with a verdict. Only fixed shapes are stored.
export async function saveReport(db: D1Database, body: string) {
  let report: Record<string, unknown>
  try {
    report = Object(JSON.parse(body))
  } catch {
    return 'bad_request'
  }
  const { deviceId, lessonId, turnId, attempt, verdict } = report

  if (!matches(deviceId, UUID) || !matches(String(attempt), COUNT)) return 'bad_request'
  if (verdict !== 'pass' && verdict !== 'retry') return 'bad_request'
  if (!findTurn(lessonId, turnId)) return 'unknown_turn'

  await db.prepare(INSERT).bind(deviceId, lessonId, turnId, Number(attempt), verdict).run()
  return null
}
