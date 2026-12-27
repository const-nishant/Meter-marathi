// Drafts surprise passenger lines with the real Sarvam API. Run by hand, from the root:
//   node --env-file=.dev.vars scripts/surprise-draft.ts <out-dir> [count]
// Send review.txt to a Marathi speaker. Only checked lines go into lessons/surprise.json.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { draftSurpriseLesson, reviewSheet } from './surprise.ts'

const apiKey = process.env.SARVAM_API_KEY
if (!apiKey) throw new Error('SARVAM_API_KEY is not set')

const [outDir, count = '12'] = process.argv.slice(2)
if (!outDir) throw new Error('Give the folder to write to')

const { lesson, dropped } = await draftSurpriseLesson(apiKey, Number(count))
writeFileSync(join(outDir, 'surprise.json'), JSON.stringify(lesson, null, 2) + '\n')
writeFileSync(join(outDir, 'review.txt'), reviewSheet(lesson))
console.log(`${lesson.turns.length} lines kept, ${dropped} dropped`)
