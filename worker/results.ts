import { findTurn } from './lessons'

interface Row {
  lesson_id: string
  turn_id: string
  tries: number
  passes: number
}

// Totals only: device ids are counted, never read out.
const BY_LINE = `SELECT lesson_id, turn_id, COUNT(*) AS tries, SUM(verdict = 'pass') AS passes
  FROM attempts GROUP BY lesson_id, turn_id ORDER BY lesson_id, turn_id`
const DRIVERS = 'SELECT COUNT(DISTINCT device_id) AS drivers FROM attempts'

export async function resultsPage(db: D1Database): Promise<string> {
  const { results } = await db.prepare(BY_LINE).all<Row>()
  // Only lines from the lessons are shown, so nothing a caller typed reaches the page.
  const lines = results.flatMap((row) => {
    const turn = findTurn(row.lesson_id, row.turn_id)
    return turn ? [{ ...row, line: turn.line }] : []
  })
  if (!lines.length) return page('<p>No replies logged yet.</p>')

  const drivers = (await db.prepare(DRIVERS).first<{ drivers: number }>())?.drivers ?? 0
  const tries = lines.reduce((sum, row) => sum + row.tries, 0)
  const passes = lines.reduce((sum, row) => sum + row.passes, 0)
  const cells = lines.map(
    (row) =>
      `<tr><td>${row.lesson_id}</td><td lang="mr">${row.line}</td>` +
      `<td>${row.tries}</td><td>${row.passes}</td><td>${Math.round((100 * row.passes) / row.tries)}%</td></tr>`,
  )

  return page(`<p>${drivers} drivers, ${tries} tries, ${passes} passed</p>
<table>
<tr><th>Lesson</th><th>Passenger said</th><th>Tries</th><th>Passed</th><th>Rate</th></tr>
${cells.join('\n')}
</table>`)
}

const page = (body: string) => `<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Meter Marathi results</title>
<style>body{font-family:sans-serif;margin:1rem}table{border-collapse:collapse}th,td{border:1px solid #999;padding:.4rem;text-align:left}</style>
<h1>Results</h1>
${body}
`
