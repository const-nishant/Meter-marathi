// Runs the judge on the labelled replies against the real Sarvam API. Run by hand, from the root:
//   node --env-file=.dev.vars scripts/judge-eval.ts
import { readFileSync } from 'node:fs'
import { NOT_JUDGED_HI, judge } from '../worker/judge.ts'
import { summarise } from './score.ts'

const read = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

const apiKey = process.env.SARVAM_API_KEY
if (!apiKey) throw new Error('SARVAM_API_KEY is not set')

const lesson = read('../lessons/destination.json')
const results = []
// One at a time, to stay inside the rate limit.
for (const { turnId, reply, expected, kind } of read('./judge-cases.json')) {
  const turn = lesson.turns.find((t: { id: string }) => t.id === turnId)
  const { verdict, feedbackHi } = await judge(turn, reply, apiKey)
  const got = feedbackHi === NOT_JUDGED_HI ? null : verdict
  results.push({ turnId, reply, kind, expected, got, feedbackHi })
}

const { right, judged, errors, misses } = summarise(results)
console.log(`${right} of ${judged} verdicts as labelled, ${errors} calls failed`)
for (const m of misses) {
  console.log(`${m.turnId} ${m.kind}: "${m.reply}" expected ${m.expected}, got ${m.got}. ${m.feedbackHi}`)
}
