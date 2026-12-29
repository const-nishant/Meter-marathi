import { afterEach, expect, it, vi } from 'vitest'
import app from '../worker/index'

const env = { SARVAM_API_KEY: 'test-key' }
const judged = JSON.stringify({ reason: 'ok', verdict: 'pass', feedbackHi: 'बहुत अच्छा।' })

// Speech stays unfinished until the test lets it go.
function stubSarvam() {
  let speak!: (reply: Response) => void
  const speech = new Promise<Response>((resolve) => (speak = resolve))
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.endsWith('/speech-to-text')) return Response.json({ transcript: 'मीटरप्रमाणे होईल' })
    if (url.endsWith('/text-to-speech')) return speech
    return Response.json({ choices: [{ message: { content: judged } }] })
  })
  return { finish: () => speak(Response.json({ audios: ['QUJD'] })) }
}

function post(path: string, stream: boolean) {
  const body = new FormData()
  body.append('audio', new File(['a'], 'reply.webm', { type: 'audio/webm' }))
  body.append('lessonId', 'destination')
  body.append('turnId', 't1')
  body.append('attempt', '1')
  if (stream) body.append('stream', '1')
  return app.request(path, { method: 'POST', body }, env)
}

afterEach(() => vi.unstubAllGlobals())

it.each([
  ['/api/turn', { verdict: 'pass', feedbackHi: 'बहुत अच्छा।', feedbackAudio: null }],
  ['/api/say', { heard: 'मीटरप्रमाणे होईल', audio: null }],
])('%s sends the text before the voice is ready', async (path, text) => {
  const sarvam = stubSarvam()

  const res = await post(path, true)
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  const first = await reader.read()

  expect(res.headers.get('content-type')).toBe('application/x-ndjson')
  expect(JSON.parse(first.value!)).toMatchObject(text)

  sarvam.finish()
  const second = await reader.read()
  expect(JSON.parse(second.value!)).toEqual({ voice: 'data:audio/mpeg;base64,QUJD' })
  expect((await reader.read()).done).toBe(true)
}, 1000)

it('still sends one answer to a page that does not ask for two parts', async () => {
  stubSarvam().finish()

  const res = await post('/api/turn', false)

  expect(await res.json()).toMatchObject({ feedbackAudio: 'data:audio/mpeg;base64,QUJD' })
})
