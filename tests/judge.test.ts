import { afterEach, describe, expect, it, vi } from 'vitest'
import { judge } from '../worker/judge'

const turn = {
  line: 'अंधेरी स्टेशनला चलणार का?',
  examples: ['हो, बसा.', 'हो, चला.'],
}
const answer = { verdict: 'pass', feedbackHi: 'बढ़िया जवाब।', sayThis: 'हो, बसा.' }
const fallback = {
  verdict: 'retry',
  feedbackHi: 'अभी जाँच नहीं हो पाई। ऐसे कहकर देखिए।',
  sayThis: 'हो, बसा.',
}

const completion = (content: string | null) =>
  Response.json({ choices: [{ message: { content } }] })

function stubSarvam(reply: () => Response) {
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => reply())
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const run = (transcript = 'हो बसा', timeoutMs?: number) =>
  judge(turn, transcript, 'test-key', timeoutMs)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('judge', () => {
  it('returns the verdict from valid JSON', async () => {
    const fetchMock = stubSarvam(() => completion(JSON.stringify(answer)))

    expect(await run()).toEqual(answer)

    const [url, init] = fetchMock.mock.calls[0]
    const sent = JSON.parse(init.body as string)
    const prompt = sent.messages.map((m: { content: string }) => m.content).join('\n')
    expect(url).toBe('https://api.sarvam.ai/v2/chat/completions')
    expect(init.headers).toMatchObject({ 'api-subscription-key': 'test-key' })
    expect(sent.model).toBe('sarvam-105b')
    expect(sent.response_format.type).toBe('json_schema')
    expect(sent).toHaveProperty('reasoning_effort', null)
    for (const text of [turn.line, ...turn.examples, 'हो बसा']) {
      expect(prompt).toContain(text)
    }
  })

  it('reads JSON wrapped in extra text', async () => {
    stubSarvam(() => completion('Here you go:\n```json\n' + JSON.stringify(answer) + '\n```'))

    expect(await run()).toEqual(answer)
  })

  it.each([
    ['pass', 'या प्रश्नाचे उत्तर द्या.', 'आपका जवाब सही है।'],
    ['retry', 'तुमचे उत्तर वेगळे आहे.', 'एक बार फिर कोशिश कीजिए।'],
  ])('keeps a %s verdict but replaces feedback written in Marathi', async (verdict, marathi, hindi) => {
    stubSarvam(() => completion(JSON.stringify({ ...answer, verdict, feedbackHi: marathi })))

    expect(await run()).toEqual({ ...answer, verdict, feedbackHi: hindi })
  })

  it('takes the phrase to repeat from the lesson, never from the model', async () => {
    stubSarvam(() => completion(JSON.stringify({ ...answer, sayThis: 'हाँ, बैठिए।' })))

    expect(await run()).toEqual(answer)
  })

  it('asks for another try without calling Sarvam when nothing was heard', async () => {
    const fetchMock = stubSarvam(() => completion(JSON.stringify(answer)))

    expect(await run('  ')).toEqual({
      verdict: 'retry',
      feedbackHi: 'आवाज़ साफ़ नहीं आई। फिर से बोलिए।',
      sayThis: 'हो, बसा.',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['Hindi', 'हाँ, खाली है, बैठिए।'],
    ['Hindi', 'मीटर के हिसाब से होगा।'],
    ['Hindi', 'कौन से स्टेशन जाना है?'],
    ['Hindi', 'मैं खाली हूं।'],
  ])('asks for Marathi on a reply in %s without asking the model: %s', async (_language, reply) => {
    const fetchMock = stubSarvam(() => completion(JSON.stringify(answer)))

    expect(await run(reply)).toEqual({
      verdict: 'retry',
      feedbackHi: 'यह मराठी नहीं है। मराठी में बोलिए।',
      sayThis: 'हो, बसा.',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    'हो, बसा.',
    'नाही, मी जेवायला चाललोय.',
    'मीटर लावतो, जेवढं येईल तेवढं.',
    'स्टेशन? OK.',
    'हो, आहे, क्या बात.',
    // A learner's slip inside a Marathi reply: it shares a word with the lesson.
    'हो, बसा, खाली है.',
  ])('leaves a Marathi or mixed reply to the model: %s', async (reply) => {
    const fetchMock = stubSarvam(() => completion(JSON.stringify(answer)))

    await run(reply)

    expect(fetchMock).toHaveBeenCalledOnce()
  })

  it.each([
    ['broken JSON', () => completion('{"verdict":"pass",')],
    ['an unknown verdict', () => completion(JSON.stringify({ ...answer, verdict: 'maybe' }))],
    ['no content', () => completion(null)],
    ['an error status', () => new Response('{}', { status: 429 })],
  ])('falls back to the stored example on %s', async (_name, reply) => {
    stubSarvam(reply)

    expect(await run()).toEqual(fallback)
  })

  it('falls back when Sarvam does not answer in time', async () => {
    vi.stubGlobal(
      'fetch',
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          const signal = init.signal as AbortSignal
          signal.addEventListener('abort', () => reject(signal.reason))
        }),
    )

    expect(await run('हो बसा', 5)).toEqual(fallback)
  }, 1000)
})
