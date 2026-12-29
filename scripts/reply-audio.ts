// Makes the model reply for each line with the real Sarvam API. Run by hand, from the root:
//   node --env-file=.dev.vars scripts/reply-audio.ts web/public
// Existing files are skipped: after changing a reply, delete its mp3 and run again.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { makePassengerAudio } from './audio.ts'

const apiKey = process.env.SARVAM_API_KEY
if (!apiKey) throw new Error('SARVAM_API_KEY is not set')

const [outDir] = process.argv.slice(2)
if (!outDir) throw new Error('Give the folder to write to')

const folder = new URL('../lessons/', import.meta.url)
const replies = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8')))
  .map((lesson) => ({
    ...lesson,
    turns: lesson.turns.map((turn: { audio: string; examples: string[] }) => ({
      ...turn,
      line: turn.examples[0],
      audio: turn.audio.replace(/\.mp3$/, '-reply.mp3'),
    })),
  }))

const { made, failed } = await makePassengerAudio(replies, apiKey, 'ishita_mr_conversational', {
  exists: (path) => existsSync(join(outDir, path)),
  write: (path, bytes) => {
    mkdirSync(dirname(join(outDir, path)), { recursive: true })
    writeFileSync(join(outDir, path), bytes)
  },
})

console.log(`${made.length} made, ${failed.length} failed`)
for (const line of failed) console.log(line)
if (failed.length) process.exitCode = 1
