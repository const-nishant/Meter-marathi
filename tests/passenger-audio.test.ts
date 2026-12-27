import { afterEach, describe, expect, it, vi } from 'vitest'
import { makePassengerAudio } from '../scripts/audio'
import type { Lesson } from '../shared/types'

const turn = (id: string, line: string) => ({
  id,
  line,
  audio: `/audio/cng/${id}.mp3`,
  examples: ['हो.'],
  hintHi: 'हाँ कहें।',
})
const lessons: Lesson[] = [
  { id: 'cng', title: 'CNG', turns: [turn('t1', 'येणार का?'), turn('t2', 'किती वेळ?')] },
]
const spoken = () => Response.json({ audios: [btoa('mp3 bytes')] })

function files(existing: string[] = []) {
  const written = new Map<string, Uint8Array>()
  return {
    written,
    exists: (path: string) => existing.includes(path),
    write: (path: string, bytes: Uint8Array) => void written.set(path, bytes),
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('passenger audio', () => {
  it('speaks each line in Marathi and saves it under the path in the lesson', async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => spoken())
    vi.stubGlobal('fetch', fetch)
    const disk = files()

    const result = await makePassengerAudio(lessons, 'key', 'a-voice', disk)

    expect(result).toEqual({ made: ['/audio/cng/t1.mp3', '/audio/cng/t2.mp3'], failed: [] })
    expect(new TextDecoder().decode(disk.written.get('/audio/cng/t1.mp3'))).toBe('mp3 bytes')
    const [url, init] = fetch.mock.calls[0]
    expect(url).toBe('https://api.sarvam.ai/text-to-speech')
    expect(init.headers).toMatchObject({ 'api-subscription-key': 'key' })
    expect(JSON.parse(init.body as string)).toEqual({
      text: 'येणार का?',
      model: 'bulbul:v4-flash',
      language_code: 'mr-IN',
      speaker: 'a-voice',
      output_audio_codec: 'mp3',
    })
  })

  it('does not pay again for a file that is already there', async () => {
    const fetch = vi.fn(async () => spoken())
    vi.stubGlobal('fetch', fetch)

    const result = await makePassengerAudio(lessons, 'key', 'a-voice', files(['/audio/cng/t1.mp3']))

    expect(result.made).toEqual(['/audio/cng/t2.mp3'])
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('writes nothing for a failed line and still does the rest', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('no credits', { status: 402 }))
      .mockResolvedValueOnce(spoken())
    vi.stubGlobal('fetch', fetch)
    const disk = files()

    const result = await makePassengerAudio(lessons, 'key', 'a-voice', disk)

    expect(result.failed).toEqual(['/audio/cng/t1.mp3 (402)'])
    expect([...disk.written.keys()]).toEqual(['/audio/cng/t2.mp3'])
  })
})
