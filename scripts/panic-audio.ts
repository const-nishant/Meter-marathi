// Makes the help phrases with the real Sarvam API. Run by hand, from the root:
//   node --env-file=.dev.vars scripts/panic-audio.ts web/public
// Existing files are skipped: after changing a phrase, delete its mp3 and run again.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { panicPhrases } from '../web/src/lib/panic.ts'
import { makePassengerAudio } from './audio.ts'

const apiKey = process.env.SARVAM_API_KEY
if (!apiKey) throw new Error('SARVAM_API_KEY is not set')

const [outDir] = process.argv.slice(2)
if (!outDir) throw new Error('Give the folder to write to')

const turns = panicPhrases.map(({ mr, audio }) => ({ line: mr, audio }))

const { made, failed } = await makePassengerAudio(
  [{ turns } as never],
  apiKey,
  'ishita_mr_conversational',
  {
    exists: (path) => existsSync(join(outDir, path)),
    write: (path, bytes) => {
      mkdirSync(dirname(join(outDir, path)), { recursive: true })
      writeFileSync(join(outDir, path), bytes)
    },
  },
)

console.log(`${made.length} made, ${failed.length} failed`)
for (const line of failed) console.log(line)
if (failed.length) process.exitCode = 1
