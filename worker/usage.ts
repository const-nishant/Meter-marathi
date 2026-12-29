// A hard stop for the day, so that nobody can use up the Sarvam credits. The rate limit
// only slows one address. If the count cannot be kept, the call goes through.
export async function underDailyCap(
  db: D1Database | undefined,
  route: string,
  limit: number,
): Promise<boolean> {
  if (!db) return true
  try {
    const row = await db
      .prepare(
        `INSERT INTO usage (day, route, count) VALUES (date('now'), ?, 1)
         ON CONFLICT (day, route) DO UPDATE SET count = count + 1 RETURNING count`,
      )
      .bind(route)
      .first<{ count: number }>()
    return !row || row.count <= limit
  } catch {
    console.error('usage count failed')
    return true
  }
}
