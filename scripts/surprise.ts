import type { Lesson } from '../shared/types'

const CHAT_URL = 'https://api.sarvam.ai/v2/chat/completions'
const devanagari = /[\u0900-\u097F]/

const PROMPT = (count: number) => `Write ${count} surprise things a passenger might say to an auto rickshaw driver in Mumbai or Pune, in simple spoken Marathi.
They are off the usual script of destination, route, fare and payment: for example asking to wait, to stop for water, about luggage, music, a child, a lost phone, feeling unwell, the weather.
Each must be answerable in one short sentence. No rude or unsafe topics, no real people or brands.
For each turn give:
line: what the passenger says, in Marathi (Devanagari)
examples: two different short replies the driver could say, in Marathi (Devanagari)
hintHi: in Hindi, what to answer, then one word from the replies in «» with its Hindi meaning, like: हाँ कहें। «थांबतो» मतलब रुकता हूँ।
Reply as JSON only: {"turns": [...]}`

const text = (value: unknown): value is string =>
  typeof value === 'string' && devanagari.test(value)

// The same rules the lesson format test applies.
function usable(turn: any): boolean {
  const { line, examples, hintHi } = Object(turn)
  if (!text(line) || !text(hintHi) || !Array.isArray(examples)) return false
  if (!examples.every(text) || new Set(examples).size < 2) return false
  const word = hintHi.match(/«(.+?)»/)?.[1]
  return !!word && examples.join('\n').includes(word)
}

// A draft only: a Marathi speaker checks it before it becomes a lesson.
export async function draftSurpriseLesson(apiKey: string, count: number) {
  const res = await fetch(CHAT_URL, {
    method: 'POST',
    headers: { 'api-subscription-key': apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'sarvam-105b',
      messages: [{ role: 'user', content: PROMPT(count) }],
      reasoning_effort: 'none',
      temperature: 0.7,
      max_tokens: 4000,
    }),
    signal: AbortSignal.timeout(90_000),
  })
  if (!res.ok) throw new Error(`Sarvam answered ${res.status}`)

  const data = (await res.json()) as { choices: { message: { content: string } }[] }
  const content = data.choices[0].message.content
  const { turns } = JSON.parse(content.slice(content.indexOf('{'), content.lastIndexOf('}') + 1))
  const good = (turns as any[]).filter(usable)

  const lesson: Lesson = {
    id: 'surprise',
    title: 'अचानक प्रश्न',
    turns: good.map(({ line, examples, hintHi }, i) => ({
      id: `t${i + 1}`,
      line,
      audio: `/audio/surprise/t${i + 1}.mp3`,
      examples,
      hintHi,
    })),
  }
  return { lesson, dropped: turns.length - good.length }
}

export function reviewSheet({ turns }: Lesson) {
  const rows = turns.map(
    ({ id, line, examples, hintHi }) =>
      `${id}\nPassenger: ${line}\n${examples.map((e) => `Reply: ${e}`).join('\n')}\nHindi hint: ${hintHi}\nOK / correction:\n`,
  )
  return `Please check that this Marathi sounds natural when spoken.\n\n${rows.join('\n')}`
}
