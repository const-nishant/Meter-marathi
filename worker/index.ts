import { Hono, type Context, type MiddlewareHandler } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { isLang, type Lang } from '../shared/languages'
import type { ApiError, GroupResponse, ReadResponse, SayResponse, TurnResponse } from '../shared/types'
import { logAttempt } from './attempts'
import { CODE, groupTotals, parseGroup, saveGroup } from './group'
import { judge } from './judge'
import { spoken, texts } from './language'
import { findTurn } from './lessons'
import { toMeaning } from './meaning'
import { saveReport } from './report'
import { resultsPage } from './results'
import { SarvamError, transcribe } from './sarvam'
import { textThenVoice } from './stream'
import { toMarathi } from './translate'
import { speak, speakMarathi } from './tts'
import { callerKey, underDailyCap } from './usage'
import { readText } from './vision'

const MAX_AUDIO_BYTES = 1024 * 1024

// Room for the form fields around the largest allowed recording.
const MAX_BODY_BYTES = MAX_AUDIO_BYTES + 16 * 1024
const TOO_LARGE: ApiError = { error: { code: 'too_large', message: 'Audio must be 1 MB or less' } }

// The page shrinks a photo before sending it, so this is plenty.
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const PHOTO_TYPES = new Set(['image/jpeg', 'image/png'])
const TOO_LARGE_PHOTO: ApiError = { error: { code: 'too_large', message: 'Photo must be 2 MB or less' } }
// Long signs are cut, to keep the translation and speech short.
const MAX_SIGN_CHARS = 500

const TOO_LARGE_REPORT: ApiError = { error: { code: 'too_large', message: 'Report is too large' } }

const BAD_GROUP: ApiError = {
  error: { code: 'bad_request', message: 'Send a group code, a device id and a count' },
}

// Not "rate_limited": waiting a minute does not help here.
const DAY_USED_UP: ApiError = {
  error: { code: 'daily_limit', message: 'The limit for today is used up' },
}

type Env = {
  Bindings: {
    SARVAM_API_KEY: string
    DB: D1Database
    TURN_LIMITER?: RateLimit
    DAILY_TURNS?: number
    DAILY_SAYS?: number
    CALLER_TURNS?: number
    CALLER_SAYS?: number
    DAILY_READS?: number
    CALLER_READS?: number
  }
}

const app = new Hono<Env>()

// Pages saved on a phone before there was a choice send no language.
const langOf = (value: unknown): Lang => (isLang(value) ? value : 'hi')

// Counts this call against the day. False when the caller's share or the total is used up.
async function withinDay(c: Context<Env>, route: string, total: number, each: number) {
  const caller = await callerKey(
    c.req.header('cf-connecting-ip') ?? 'unknown',
    new Date().toISOString().slice(0, 10),
    c.env.SARVAM_API_KEY,
  )
  return underDailyCap(c.env.DB, route, { total, each }, caller)
}

// One address cannot send requests without end. Each name is counted on its own.
const rateLimit = (name = ''): MiddlewareHandler<Env> => async (c, next) => {
  const limit = await c.env.TURN_LIMITER?.limit({
    key: name + (c.req.header('cf-connecting-ip') ?? 'unknown'),
  })
  if (limit && !limit.success) {
    return c.json<ApiError>(
      { error: { code: 'rate_limited', message: 'Too many requests, wait a minute' } },
      429,
    )
  }
  await next()
}

// Every turn and every sentence asked for costs Sarvam credits.
app.use('/api/turn', rateLimit())
app.use('/api/say', rateLimit('say:'))
app.use('/api/read', rateLimit('read:'))
app.use('/api/group', rateLimit('group:'))
app.use('/api/group', bodyLimit({ maxSize: 1024, onError: (c) => c.json(BAD_GROUP, 400) }))
app.use('/api/report', rateLimit('report:'))
app.use('/api/results', rateLimit('results:'))
app.use('/api/report', bodyLimit({ maxSize: 1024, onError: (c) => c.json(TOO_LARGE_REPORT, 413) }))
app.get('/api/group', async (c) => {
  const code = c.req.query('code') ?? ''
  if (!CODE.test(code)) return c.json(BAD_GROUP, 400)
  return c.json<GroupResponse>(await groupTotals(c.env.DB, code))
})

app.post('/api/group', async (c) => {
  const group = parseGroup(await c.req.text())
  if (!group) return c.json(BAD_GROUP, 400)
  // No Sarvam call here; the cap stops the table from being filled by a script.
  if (!(await withinDay(c, 'group', 2000, 50))) return c.json(DAY_USED_UP, 429)
  return c.json<GroupResponse>(await saveGroup(c.env.DB, group))
})

app.use('/api/turn', bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json(TOO_LARGE, 413) }))

app.use('/api/say', bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => c.json(TOO_LARGE, 413) }))

const sttError = (c: Context<Env>, error: unknown) => {
  if (!(error instanceof SarvamError)) throw error
  return error.reason === 'timeout'
    ? c.json<ApiError>(
        { error: { code: 'stt_timeout', message: 'Transcription timed out' } },
        504,
      )
    : c.json<ApiError>(
        { error: { code: 'stt_failed', message: 'Could not transcribe the audio' } },
        502,
      )
}

app.use(
  '/api/read',
  bodyLimit({ maxSize: MAX_PHOTO_BYTES + 16 * 1024, onError: (c) => c.json(TOO_LARGE_PHOTO, 413) }),
)

app.get('/api/health', (c) => c.json({ ok: true }))

// Under /api/ because only those paths reach the Worker before the site's files.
app.get('/api/results', async (c) => c.html(await resultsPage(c.env.DB)))

app.post('/api/report', async (c) => {
  const error = await saveReport(c.env.DB, await c.req.text())
  if (!error) return c.json({ ok: true })
  const message = error === 'unknown_turn' ? 'Unknown lesson or turn' : 'Missing or invalid field'
  return c.json<ApiError>({ error: { code: error, message } }, 400)
})

app.post('/api/turn', async (c) => {
  const form = await c.req.parseBody().catch(() => null)
  const audio = form?.audio
  if (
    !(audio instanceof File) ||
    !form?.lessonId ||
    !form.turnId ||
    !form.attempt
  ) {
    return c.json<ApiError>(
      { error: { code: 'bad_request', message: 'Missing or invalid field' } },
      400,
    )
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return c.json(TOO_LARGE, 413)
  }

  const turn = findTurn(form.lessonId, form.turnId)
  if (!turn) {
    return c.json<ApiError>(
      { error: { code: 'unknown_turn', message: 'Unknown lesson or turn' } },
      400,
    )
  }

  // Counted only now, so a request that is refused anyway uses up nothing.
  if (!(await withinDay(c, 'turn', c.env.DAILY_TURNS ?? 1000, c.env.CALLER_TURNS ?? 200))) {
    return c.json(DAY_USED_UP, 429)
  }

  let transcript: string
  try {
    transcript = await transcribe(audio, c.env.SARVAM_API_KEY)
  } catch (error) {
    return sttError(c, error)
  }

  const lang = langOf(form.lang)
  const { verdict, feedbackHi, sayThis } = await judge(
    turn,
    transcript,
    c.env.SARVAM_API_KEY,
    undefined,
    lang,
  )
  // A reply that could not be checked says nothing about the driver.
  const logged =
    feedbackHi === texts[lang].notJudged
      ? undefined
      : logAttempt(c.env.DB, {
          deviceId: form.deviceId,
          lessonId: form.lessonId,
          turnId: form.turnId,
          attempt: form.attempt,
          verdict,
        })
  const voice = speak(feedbackHi, lang, c.env.SARVAM_API_KEY)
  const text: TurnResponse = { transcript, verdict, feedbackHi, sayThis, feedbackAudio: null }
  if (form.stream === '1') return textThenVoice(text, voice, logged)

  await logged
  return c.json<TurnResponse>({ ...text, feedbackAudio: await voice })
})

// "How do I say this?": the driver's own language in, spoken Marathi out. Nothing is saved.
app.post('/api/say', async (c) => {
  const form = await c.req.parseBody().catch(() => null)
  const audio = form?.audio
  if (!(audio instanceof File)) {
    return c.json<ApiError>(
      { error: { code: 'bad_request', message: 'Missing or invalid field' } },
      400,
    )
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return c.json(TOO_LARGE, 413)
  }

  if (!(await withinDay(c, 'say', c.env.DAILY_SAYS ?? 300, c.env.CALLER_SAYS ?? 60))) {
    return c.json(DAY_USED_UP, 429)
  }

  const lang = langOf(form?.lang)
  let heard: string
  try {
    heard = await transcribe(audio, c.env.SARVAM_API_KEY, undefined, spoken[lang].code)
  } catch (error) {
    return sttError(c, error)
  }
  if (!heard.trim()) {
    return c.json<ApiError>({ error: { code: 'not_heard', message: 'Nothing was heard' } }, 422)
  }

  const marathi = await toMarathi(heard, c.env.SARVAM_API_KEY, undefined, lang)
  if (!marathi) {
    return c.json<ApiError>(
      { error: { code: 'translate_failed', message: 'Could not translate' } },
      502,
    )
  }

  const voice = speakMarathi(marathi, c.env.SARVAM_API_KEY)
  const text: SayResponse = { heard, marathi, audio: null }
  if (form?.stream === '1') return textThenVoice(text, voice)
  return c.json<SayResponse>({ ...text, audio: await voice })
})

// "Read the board": a photo of a sign in, what it says in the driver's language out. Nothing is saved here.
app.post('/api/read', async (c) => {
  const form = await c.req.parseBody().catch(() => null)
  const photo = form?.photo
  if (!(photo instanceof File) || !PHOTO_TYPES.has(photo.type)) {
    return c.json<ApiError>(
      { error: { code: 'bad_request', message: 'Missing or invalid field' } },
      400,
    )
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    return c.json(TOO_LARGE_PHOTO, 413)
  }

  if (!(await withinDay(c, 'read', c.env.DAILY_READS ?? 200, c.env.CALLER_READS ?? 40))) {
    return c.json(DAY_USED_UP, 429)
  }

  const sign = await readText(photo, c.env.SARVAM_API_KEY)
  if (sign === null) {
    return c.json<ApiError>(
      { error: { code: 'read_failed', message: 'Could not read the photo' } },
      502,
    )
  }
  const marathi = sign.trim().slice(0, MAX_SIGN_CHARS)
  if (!/\p{Script=Devanagari}/u.test(marathi)) {
    return c.json<ApiError>(
      { error: { code: 'no_text', message: 'No Marathi text in the photo' } },
      422,
    )
  }

  const lang = langOf(form?.lang)
  const hindi = await toMeaning(marathi, lang, c.env.SARVAM_API_KEY)
  const voice = hindi ? speak(hindi, lang, c.env.SARVAM_API_KEY) : Promise.resolve(null)
  const text: ReadResponse = { marathi, hindi, audio: null }
  if (form?.stream === '1') return textThenVoice(text, voice)
  return c.json<ReadResponse>({ ...text, audio: await voice })
})

app.notFound((c) =>
  c.json<ApiError>({ error: { code: 'not_found', message: 'Not found' } }, 404),
)

app.onError((error, c) => {
  console.error('request failed', error.name)
  return c.json<ApiError>({ error: { code: 'internal', message: 'Something went wrong' } }, 500)
})

export default app
