import type { TurnResponse } from '../shared/types'

interface Attempt {
  deviceId: unknown
  lessonId: unknown
  turnId: unknown
  attempt: unknown
  verdict: TurnResponse['verdict']
}

// Only fixed shapes are stored, so free text such as a name never reaches the database.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const SLUG = /^[a-z0-9-]{1,32}$/
export const COUNT = /^[1-9][0-9]?$/

export const matches = (value: unknown, pattern: RegExp) =>
  typeof value === 'string' && pattern.test(value)

export async function logAttempt(db: D1Database, entry: Attempt): Promise<void> {
  const valid =
    matches(entry.deviceId, UUID) &&
    matches(entry.lessonId, SLUG) &&
    matches(entry.turnId, SLUG) &&
    matches(entry.attempt, COUNT)
  if (!valid) return

  try {
    await db
      .prepare(
        'INSERT INTO attempts (device_id, lesson_id, turn_id, attempt, verdict) VALUES (?, ?, ?, ?, ?)',
      )
      .bind(entry.deviceId, entry.lessonId, entry.turnId, Number(entry.attempt), entry.verdict)
      .run()
  } catch {
    console.error('attempt log failed')
  }
}
