// Makes the passengers' lines with the real Sarvam API. Run by hand, from the root:
//   node --env-file=.dev.vars scripts/passenger-audio.ts <out-dir> [speaker]
// The site serves web/public, so that is the out-dir for audio that ships.
// Existing files are skipped: after changing a line, delete its mp3 and run again.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { makePassengerAudio } from './audio.ts'

const apiKey = process.env.SARVAM_API_KEY
if (!apiKey) throw new Error('SARVAM_API_KEY is not set')

const [outDir, speaker = 'ishita_mr_conversational'] = process.argv.slice(2)
if (!outDir) throw new Error('Give the folder to write to')

const folder = new URL('../lessons/', import.meta.url)
const lessons = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8')))

const { made, failed } = await makePassengerAudio(lessons, apiKey, speaker, {
  exists: (path) => existsSync(join(outDir, path)),
  write: (path, bytes) => {
    mkdirSync(dirname(join(outDir, path)), { recursive: true })
    writeFileSync(join(outDir, path), bytes)
  },
})

console.log(`${made.length} made, ${failed.length} failed`)
for (const line of failed) console.log(line)
if (failed.length) process.exitCode = 1
