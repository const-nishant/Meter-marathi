import { afterEach, expect, it, vi } from 'vitest'
import { TurnError, sendSay, sendTurn } from './api'

const turn = { audio: new Blob(['a']), lessonId: 'destination', turnId: 't1', attempt: 1 }
const text = { transcript: 'हो', verdict: 'pass', feedbackHi: 'सही', sayThis: 'हो', feedbackAudio: null }

function stubStream() {
  let page!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (controller) => void (page = controller) })
  const fetchMock = vi.fn(
    async (_url: string, _init: RequestInit) =>
      new Response(body, { headers: { 'content-type': 'application/x-ndjson' } }),
  )
  vi.stubGlobal('fetch', fetchMock)
  const bytes = (part: string) => page.enqueue(new TextEncoder().encode(part))
  return { fetchMock, bytes, close: () => page.close(), fail: () => page.error(new Error('gone')) }
}

afterEach(() => vi.unstubAllGlobals())

it('gives the text at once and the voice when it arrives', async () => {
  const server = stubStream()
  // Cut in odd places, as a slow connection does.
  const line = `${JSON.stringify(text)}\n`
  server.bytes(line.slice(0, 20))
  server.bytes(line.slice(20))

  const reply = await sendTurn(turn)

  expect(reply).toMatchObject(text)
  expect((server.fetchMock.mock.calls[0][1].body as FormData).get('stream')).toBe('1')

  server.bytes('{"voice":"data:audio/')
  server.bytes('mpeg;base64,QUJD"}\n')
  server.close()
  expect(await reply.voice).toBe('data:audio/mpeg;base64,QUJD')
})

it('has no voice when the connection drops after the text', async () => {
  const server = stubStream()
  server.bytes(`${JSON.stringify({ heard: 'क', marathi: 'म', audio: null })}\n`)

  const reply = await sendSay(new Blob(['a']))
  server.fail()

  expect(await reply.voice).toBeNull()
})

it('is an error when the connection drops before the text', async () => {
  const server = stubStream()
  server.bytes('{"heard"')
  server.fail()

  await expect(sendSay(new Blob(['a']))).rejects.toEqual(new TurnError('unknown'))
})
