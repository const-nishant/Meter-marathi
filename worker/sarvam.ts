import type { Lang } from '../shared/languages'
import type { spoken } from './language'

const STT_URL = 'https://api.sarvam.ai/speech-to-text'
const TIMEOUT_MS = 10_000

export class SarvamError extends Error {
  constructor(readonly reason: 'timeout' | 'failed') {
    super(`Sarvam ${reason}`)
  }
}

export async function transcribe(
  audio: File,
  apiKey: string,
  timeoutMs = TIMEOUT_MS,
  language: 'mr-IN' | (typeof spoken)[Lang]['code'] = 'mr-IN',
): Promise<string> {
  const body = new FormData()
  body.append('file', audio)
  body.append('model', 'saaras:v4')
  body.append('mode', 'transcribe')
  body.append('language_code', language)

  try {
    const res = await fetch(STT_URL, {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey },
      body,
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) throw new SarvamError('failed')

    const { transcript } = (await res.json()) as { transcript?: unknown }
    if (typeof transcript !== 'string') throw new SarvamError('failed')

    return transcript
  } catch (error) {
    if (error instanceof SarvamError) throw error
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    throw new SarvamError(timedOut ? 'timeout' : 'failed')
  }
}
