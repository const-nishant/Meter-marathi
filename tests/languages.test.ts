import { afterEach, describe, expect, it, vi } from 'vitest'
import { languages, type Lang } from '../shared/languages'
import app from '../worker/index'
import { judge } from '../worker/judge'
import { spoken, texts } from '../worker/language'
import { politeTip } from '../worker/politeness'

const all = Object.keys(languages) as Lang[]
const others = all.filter((lang) => lang !== 'hi')
const inScript = (lang: Lang) => new RegExp(`\\p{Script=${languages[lang].script}}`, 'u')

const VOICES: Record<Lang, [string, string]> = {
  hi: ['hi-IN', 'aparna_hi_customer'],
  bn: ['bn-IN', 'roopa_bn_conversational'],
  ta: ['ta-IN', 'nila_ta_customer'],
  te: ['te-IN', 'bindu_te_customer'],
  kn: ['kn-IN', 'sahana_kn_customer'],
  ml: ['ml-IN', 'sreejith_ml_customer'],
  gu: ['gu-IN', 'pooja_gu_customer'],
  pa: ['pa-IN', 'anand_pa_customer'],
  od: ['od-IN', 'ipsita_or_customer'],
}

function stubSarvam({ transcript = 'हो, बसा.', chat = '{}', chatStatus = 200 } = {}) {
  const fetchMock = vi.fn(async (url: string, _init: RequestInit) => {
    if (url.endsWith('/job/parse')) return Response.json({ job_id: 'job-1' }, { status: 201 })
    if (url.endsWith('/status')) return Response.json({ status: 'completed' })
    if (url.endsWith('/results')) {
      const blocks = [{ text: 'रिक्षा थांबा', reading_order: 1 }]
      return Response.json({ documents: [{ pages: [{ blocks }] }] })
    }
    if (url.includes('speech-to-text')) return Response.json({ transcript })
    if (url.includes('text-to-speech')) return Response.json({ audios: ['SUQz'] })
    return Response.json({ choices: [{ message: { content: chat } }] }, { status: chatStatus })
  })
  vi.stubGlobal('fetch', fetchMock)

  const call = (part: string) => fetchMock.mock.calls.find(([url]) => url.includes(part))![1]
  return {
    stt: () => (call('speech-to-text').body as FormData).get('language_code'),
    tts: () => JSON.parse(call('text-to-speech').body as string),
    prompt: () => JSON.parse(call('chat/completions').body as string).messages[0].content as string,
  }
}

function post(path: string, fields: Record<string, string | File>, env: object = {}) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  return app.request(path, { method: 'POST', body }, { SARVAM_API_KEY: 'test-key', ...env })
}

const audio = new File([new Uint8Array(1)], 'a.webm')
const photo = new File([new Uint8Array(1)], 'board.jpg', { type: 'image/jpeg' })
const turn = (lang?: string, env?: object, more = {}) =>
  post(
    '/api/turn',
    { audio, lessonId: 'destination', turnId: 't1', attempt: '1', ...(lang && { lang }), ...more },
    env,
  )

const feedback = async (res: Response) => ((await res.json()) as { feedbackHi: string }).feedbackHi

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('fixed texts', () => {
  it.each(all)('are written in the script of %s', (lang) => {
    for (const text of Object.values(texts[lang])) {
      const own = text.replace(/«[^»]*»/g, '')
      const letters = own.match(/\p{L}/gu) ?? []
      expect(letters.length).toBeGreaterThan(0)
      expect(letters.filter((letter) => !inScript(lang).test(letter))).toEqual([])
    }
  })

  it.each(all)('keep the Marathi words of the politeness tip in %s', (lang) => {
    const tip = politeTip('हो, बस.', lang)
    expect(tip).toContain('«बस»')
    expect(tip).toContain('«बसा»')
    expect(politeTip('नाही.', lang)).toContain('«माफ करा»')
  })
})

describe('POST /api/turn in the language of the driver', () => {
  it.each(all)('listens in Marathi and answers in %s', async (lang) => {
    const key = lang === 'hi' ? 'feedbackHi' : 'feedback'
    const own = texts[lang].offTopic
    const sent = stubSarvam({ chat: JSON.stringify({ verdict: 'retry', [key]: own }) })

    expect(await feedback(await turn(lang))).toBe(own)

    const [language_code, speaker] = VOICES[lang]
    expect(spoken[lang]).toEqual({ code: language_code, speaker })
    expect(sent.stt()).toBe('mr-IN')
    expect(sent.tts()).toMatchObject({ text: own, language_code, speaker })
    expect(sent.prompt()).toContain(`who speaks ${languages[lang].english}.`)
  })

  it.each(['xx', 'toString', ''])('takes the unknown language "%s" as Hindi', async (lang) => {
    const sent = stubSarvam({
      chat: JSON.stringify({ verdict: 'pass', feedbackHi: 'बढ़िया जवाब।' }),
    })

    expect(await feedback(await turn(lang))).toBe('बढ़िया जवाब।')
    expect(sent.tts().language_code).toBe('hi-IN')
    expect(sent.prompt()).toContain('who speaks Hindi.')
  })

  it.each(all)('logs a judged reply but not one that could not be judged in %s', async (lang) => {
    const deviceId = '3f2b8c1e-4d5a-4b6c-8d7e-9f0a1b2c3d4e'
    const send = async (chatStatus: number) => {
      const key = lang === 'hi' ? 'feedbackHi' : 'feedback'
      const chat = JSON.stringify({ verdict: 'retry', [key]: texts[lang].plainRetry })
      stubSarvam({ chat, chatStatus })
      const statement = { run: async () => ({}), first: async () => ({ count: 2 }) }
      const prepare = vi.fn((_sql: string) => ({ bind: () => statement }))
      const text = await feedback(await turn(lang, { DB: { prepare } }, { deviceId }))
      return { text, logged: prepare.mock.calls.some(([sql]) => sql.includes('INTO attempts')) }
    }

    expect(await send(200)).toEqual({ text: texts[lang].plainRetry, logged: true })
    expect(await send(500)).toEqual({ text: texts[lang].notJudged, logged: false })
  })
})

describe('judge in another language', () => {
  const lesson = { line: 'रिक्षा रिकामी आहे का?', examples: ['हो, बसा.'] }

  it.each(others)('uses the plain text when the feedback is not in the script of %s', async (lang) => {
    for (const [verdict, plain] of [
      ['pass', texts[lang].plainPass],
      ['retry', texts[lang].plainRetry],
    ]) {
      stubSarvam({ chat: JSON.stringify({ verdict, feedback: 'बढ़िया जवाब।' }) })
      const judged = await judge(lesson, 'हो, बसा.', 'test-key', undefined, lang)
      expect(judged).toEqual({ verdict, feedbackHi: plain, sayThis: 'हो, बसा.' })
    }
  })

  it.each(all)('asks for Marathi in %s when the reply is in Hindi', async (lang) => {
    const judged = await judge(lesson, 'मैं खाली हूं।', 'test-key', undefined, lang)
    expect(judged.feedbackHi).toBe(texts[lang].notMarathi)
  })
})

describe('POST /api/say in the language of the driver', () => {
  it.each(all)('listens in %s and answers in Marathi', async (lang) => {
    const sent = stubSarvam({ chat: 'मीटरने जाऊया.' })

    expect(await (await post('/api/say', { audio, lang })).json()).toMatchObject({
      marathi: 'मीटरने जाऊया.',
    })
    expect(sent.stt()).toBe(VOICES[lang][0])
    expect(sent.prompt()).toContain(`who speaks ${languages[lang].english} `)
    expect(sent.tts().language_code).toBe('mr-IN')
  })
})

describe('POST /api/read in the language of the driver', () => {
  it.each(all)('gives the meaning in %s', async (lang) => {
    const sent = stubSarvam({ chat: texts[lang].plainPass })

    expect(await (await post('/api/read', { photo, lang })).json()).toMatchObject({
      hindi: texts[lang].plainPass,
    })
    const [language_code, speaker] = VOICES[lang]
    expect(sent.prompt()).toContain(`plain ${languages[lang].english}`)
    expect(sent.tts()).toMatchObject({ language_code, speaker })
  })
})
