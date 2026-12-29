import type { ApiError, GroupResponse, ReadResponse, SayResponse, TurnResponse } from '../../../shared/types'
import { currentLang } from './i18n'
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

// The text of an answer comes first. Its voice, if any, arrives later.
export type Spoken<T> = T & { voice?: Promise<string | null> }

const timedOut = (cause: unknown) => cause instanceof Error && cause.name === 'TimeoutError'

async function* linesOf(res: Response) {
  let rest = ''
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return
    const lines = (rest + value).split('\n')
    rest = lines.pop()!
    yield* lines
  }
}

async function readParts(res: Response) {
  if (!res.headers.get('content-type')?.includes('ndjson')) return res.json()
  const lines = linesOf(res)
  const text = JSON.parse((await lines.next()).value!)
  const voice = lines
    .next()
    .then(({ value }): string | null => JSON.parse(value!).voice)
    // The text is already on the screen, so a lost voice is not an error.
    .catch(() => null)
  return { ...text, voice }
}

async function post<T extends object>(url: string, init: RequestInit): Promise<T> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  const res = await fetch(url, { ...init, method: 'POST', signal }).catch((cause) => {
    throw new TurnError(timedOut(cause) ? 'timeout' : 'network')
  })
  const data = (await readParts(res).catch((cause) => {
    if (timedOut(cause)) throw new TurnError('timeout')
    return null
  })) as T | ApiError | null
  if (!data) throw new TurnError('unknown')
  if (!res.ok || 'error' in data) {
    throw new TurnError('error' in data ? data.error.code : 'unknown')
  }

  return data
}

function newForm() {
  const body = new FormData()
  body.append('stream', '1')
  if (currentLang() !== 'hi') body.append('lang', currentLang())
  return body
}

function withAudio(audio: Blob) {
  const body = newForm()
  body.append('audio', audio, audio.type === 'audio/mp4' ? 'reply.mp4' : 'reply.webm')
  return body
}

export function sendSay(audio: Blob): Promise<Spoken<SayResponse>> {
  return post('/api/say', { body: withAudio(audio) })
}

export function sendTurn(turn: TurnRequest): Promise<Spoken<TurnResponse>> {
  const body = withAudio(turn.audio)
  body.append('lessonId', turn.lessonId)
  body.append('turnId', turn.turnId)
  body.append('attempt', String(turn.attempt))
  const deviceId = getDeviceId()
  if (deviceId) body.append('deviceId', deviceId)

  return post('/api/turn', { body })
}

export function sendRead(photo: Blob): Promise<Spoken<ReadResponse>> {
  const body = newForm()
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
