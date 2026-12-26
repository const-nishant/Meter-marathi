import { Hono } from 'hono'
import type { ApiError, TurnResponse } from '../shared/types'
import { logAttempt } from './attempts'
import { judge } from './judge'
import { findTurn } from './lessons'
import { SarvamError, transcribe } from './sarvam'
import { speakHindi } from './tts'

const MAX_AUDIO_BYTES = 1024 * 1024

const app = new Hono<{ Bindings: { SARVAM_API_KEY: string; DB: D1Database } }>()

app.get('/api/health', (c) => c.json({ ok: true }))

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
    return c.json<ApiError>(
      { error: { code: 'too_large', message: 'Audio must be 1 MB or less' } },
      413,
    )
  }

  const turn = findTurn(form.lessonId, form.turnId)
  if (!turn) {
    return c.json<ApiError>(
      { error: { code: 'unknown_turn', message: 'Unknown lesson or turn' } },
      400,
    )
  }

  let transcript: string
  try {
    transcript = await transcribe(audio, c.env.SARVAM_API_KEY)
  } catch (error) {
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

  const { verdict, feedbackHi, sayThis } = await judge(turn, transcript, c.env.SARVAM_API_KEY)
  await logAttempt(c.env.DB, {
    deviceId: form.deviceId,
    lessonId: form.lessonId,
    turnId: form.turnId,
    attempt: form.attempt,
    verdict,
  })

  const feedbackAudio = await speakHindi(feedbackHi, c.env.SARVAM_API_KEY)

  return c.json<TurnResponse>({
    transcript,
    verdict,
    feedbackHi,
    sayThis,
    feedbackAudio,
  })
})

app.notFound((c) =>
  c.json<ApiError>({ error: { code: 'not_found', message: 'Not found' } }, 404),
)

export default app
