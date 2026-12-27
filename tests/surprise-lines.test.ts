import { afterEach, describe, expect, it, vi } from 'vitest'
import { draftSurpriseLesson, reviewSheet } from '../scripts/surprise'

const good = {
  line: 'दादा, एसी आहे का?',
  examples: ['नाही, एसी नाही.', 'नाही हो, ही रिक्षा आहे.'],
  hintHi: 'बताएँ कि एसी नहीं है। «नाही» मतलब नहीं।',
}

const answers = (turns: unknown) =>
  vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json({ choices: [{ message: { content: JSON.stringify({ turns }) } }] }),
  )

afterEach(() => vi.unstubAllGlobals())

describe('surprise lines', () => {
  it('asks Sarvam 105B once and shapes the reply like a lesson', async () => {
    const fetch = answers([good, { ...good, line: 'थोडं थांबता का?' }])
    vi.stubGlobal('fetch', fetch)

    const { lesson, dropped } = await draftSurpriseLesson('key', 2)

    expect(dropped).toBe(0)
    expect(lesson.id).toBe('surprise')
    expect(lesson.turns[0]).toEqual({ id: 't1', audio: '/audio/surprise/t1.mp3', ...good })
    expect(lesson.turns[1].id).toBe('t2')
    expect(fetch).toHaveBeenCalledTimes(1)
    const body = JSON.parse(fetch.mock.calls[0][1].body as string)
    expect(body.model).toBe('sarvam-105b')
    // Left on, reasoning used the whole token budget and no lines came back.
    expect(body.reasoning_effort).toBe('none')
  })

  it.each([
    ['has no line', { ...good, line: '' }],
    ['is not in Devanagari', { ...good, line: 'Is there AC?' }],
    ['has only one reply', { ...good, examples: ['नाही.', 'नाही.'] }],
    ['has a reply in English', { ...good, examples: ['No', 'नाही.'] }],
    ['explains a word no reply uses', { ...good, hintHi: '«थांबा» मतलब रुकिए।' }],
    ['is missing', null],
  ])('drops a turn that %s', async (_case, bad) => {
    vi.stubGlobal('fetch', answers([bad, good]))

    const { lesson, dropped } = await draftSurpriseLesson('key', 2)

    expect(dropped).toBe(1)
    expect(lesson.turns).toEqual([{ id: 't1', audio: '/audio/surprise/t1.mp3', ...good }])
  })

  it('fails loudly when the call fails', async () => {
    vi.stubGlobal('fetch', async () => new Response('no', { status: 402 }))

    await expect(draftSurpriseLesson('key', 2)).rejects.toThrow('402')
  })

  it('lists every line and reply for the person checking the Marathi', async () => {
    vi.stubGlobal('fetch', answers([good]))
    const { lesson } = await draftSurpriseLesson('key', 1)

    const sheet = reviewSheet(lesson)

    for (const text of [good.line, ...good.examples, good.hintHi]) expect(sheet).toContain(text)
  })
})
