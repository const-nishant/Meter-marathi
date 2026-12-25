import type { ApiError, TurnResponse } from '../../../shared/types'

// Long enough for a slow upload, short enough that the driver is never stuck waiting.
const TIMEOUT_MS = 30_000

export class TurnError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`Turn failed: ${code}`)
    this.code = code
  }
}

export interface TurnRequest {
  audio: Blob
  lessonId: string
  turnId: string
  attempt: number
}

export async function sendTurn(turn: TurnRequest): Promise<TurnResponse> {
  const body = new FormData()
  body.append('audio', turn.audio, turn.audio.type === 'audio/mp4' ? 'reply.mp4' : 'reply.webm')
  body.append('lessonId', turn.lessonId)
  body.append('turnId', turn.turnId)
  body.append('attempt', String(turn.attempt))

  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const res = await fetch('/api/turn', { method: 'POST', body, signal }).catch(() => {
    throw new TurnError('network')
  })
  const data = (await res.json().catch(() => null)) as TurnResponse | ApiError | null
  if (!data) throw new TurnError('unknown')
  if (!res.ok || 'error' in data) {
    throw new TurnError('error' in data ? data.error.code : 'unknown')
  }

  return data
}
