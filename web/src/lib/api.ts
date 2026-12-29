import type { ApiError, GroupResponse, ReadResponse, SayResponse, TurnResponse } from '../../../shared/types'
import { getDeviceId } from './device'

// Long enough for a slow upload, short enough that the driver is never stuck waiting.
const TIMEOUT_MS = 30_000

export class TurnError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`Request failed: ${code}`)
    this.code = code
  }
}

export interface JudgedTurn {
  lessonId: string
  turnId: string
  attempt: number
}

export interface TurnRequest extends JudgedTurn {
  audio: Blob
}

export interface Report extends JudgedTurn {
  verdict: TurnResponse['verdict']
  deviceId: string
}

const timedOut = (cause: unknown) => cause instanceof Error && cause.name === 'TimeoutError'

async function post<T extends object>(url: string, init: RequestInit): Promise<T> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const res = await fetch(url, { ...init, method: 'POST', signal }).catch((cause) => {
    throw new TurnError(timedOut(cause) ? 'timeout' : 'network')
  })
  const data = (await res.json().catch((cause) => {
    if (timedOut(cause)) throw new TurnError('timeout')
    return null
  })) as T | ApiError | null
  if (!data) throw new TurnError('unknown')
  if (!res.ok || 'error' in data) {
    throw new TurnError('error' in data ? data.error.code : 'unknown')
  }

  return data
}

function withAudio(audio: Blob) {
  const body = new FormData()
  body.append('audio', audio, audio.type === 'audio/mp4' ? 'reply.mp4' : 'reply.webm')
  return body
}

export function sendSay(audio: Blob): Promise<SayResponse> {
  return post('/api/say', { body: withAudio(audio) })
}

export function sendTurn(turn: TurnRequest): Promise<TurnResponse> {
  const body = withAudio(turn.audio)
  body.append('lessonId', turn.lessonId)
  body.append('turnId', turn.turnId)
  body.append('attempt', String(turn.attempt))
  const deviceId = getDeviceId()
  if (deviceId) body.append('deviceId', deviceId)

  return post('/api/turn', { body })
}

export function sendRead(photo: Blob): Promise<ReadResponse> {
  const body = new FormData()
  body.append('photo', photo, photo.type === 'image/png' ? 'board.png' : 'board.jpg')
  return post('/api/read', { body })
}

export function sendGroup(code: string, said: number): Promise<GroupResponse> {
  return post('/api/group', {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, deviceId: getDeviceId(), said }),
  })
}

export async function sendReport(report: Report): Promise<void> {
  await post('/api/report', {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(report),
  })
}
