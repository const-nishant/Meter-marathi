import { describe, expect, it } from 'vitest'
import { languages, type Lang } from '../../../shared/languages'
import { lessons } from './lessons'
import { dictionary, translatePage, useLanguage } from './local'
import { panicPhrases } from './panic'
import { wordOf } from './word'

const DEVANAGARI = /[\u0904-\u0963\u0966-\u097F]/
const others = (Object.keys(languages) as Lang[]).filter((lang) => lang !== 'hi')
const sources = {
  ...import.meta.glob<string>(['../components/*.tsx', './*.ts', '!**/*.test.*'], {
    eager: true, query: '?raw', import: 'default',
  }),
}
// Text for scripts is always in quotes. The help phrases are only in the built page.
const used = Object.entries(sources)
  .filter(([file]) => !/panic|word\.ts/.test(file))
  .flatMap(([, code]) => [...code.replace(/^\s*\/\/.*$/gm, '').matchAll(/'([^'\n]*)'/g)])
  .map(([, text]) => text)
  .filter((text) => DEVANAGARI.test(text))

const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()

it('has no text on a screen that skips the translation', () => {
  for (const [file, code] of Object.entries(sources)) {
    if (/word\.ts/.test(file)) continue
    const bare = code.replace(/^\s*\/\/.*$/gm, '').replace(/'[^'\n]*'/g, '')
    expect(bare, file).not.toMatch(DEVANAGARI)
  }
})

describe.each(others)('%s', (lang) => {
  const { app, page, lessons: meanings } = dictionary(lang)

  it('has every text the screens use', () => {
    expect(used.filter((text) => !app[text])).toEqual([])
    expect(panicPhrases.filter(({ hi }) => !page[hi])).toEqual([])
  })

  it('is written in its own script and keeps the values to fill in', () => {
    const script = new RegExp(`\\p{Script=${languages[lang].script}}`, 'u')
    for (const [hindi, text] of Object.entries({ ...app, ...page })) {
      expect(text).not.toMatch(DEVANAGARI)
      expect(text, hindi).toMatch(script)
      expect(names(text), hindi).toEqual(names(hindi))
    }
  })

  it('explains every line and still names the Marathi word to learn', () => {
    for (const { lesson } of lessons) {
      for (const turn of lesson.turns) {
        const { line, reply, hint } = meanings[`${lesson.id}/${turn.id}`]
        expect(line && reply).toBeTruthy()
        const learned = wordOf({ ...turn, hintHi: hint! })
        expect(learned.word).toBe(wordOf(turn).word)
        expect(learned.meaning).not.toMatch(DEVANAGARI)
      }
    }
  })
})

it('has the Hindi meaning of every line', () => {
  for (const { lesson } of lessons) {
    for (const { id } of lesson.turns) {
      expect(dictionary('hi').lessons[`${lesson.id}/${id}`]).toMatchObject({
        line: expect.stringMatching(DEVANAGARI),
        reply: expect.stringMatching(DEVANAGARI),
      })
    }
  }
})

it('puts a built page into another language', () => {
  useLanguage('ta')
  const { page, app } = dictionary('ta')
  const html = translatePage(
    '<html lang="hi" data-x><head><title>काम के वाक्य: मीटर मराठी</title></head>' +
      '<a class="x" href="/daily/">\n  होम पेज </a><a href="/ta/say/">x</a><a href="/language/">y</a>' +
      '<p lang="mr">चला</p><script>"होम पेज"</script></html>',
    'ta',
  )

  expect(html).toContain('<html lang="ta" data-x>')
  expect(html).toMatch(/<head><script src="\/i18n\/ta\.js\?v=[0-9a-f]{8}">/)
  expect(html).toContain(`<title>${page['काम के वाक्य']}: ${app['मीटर मराठी']}</title>`)
  expect(html).toContain(`<a class="x" href="/ta/daily/">\n  ${app['होम पेज']} </a>`)
  expect(html).toContain('<a href="/ta/say/">')
  expect(html).toContain('<a href="/language/">')
  expect(html).toContain('<p lang="mr">चला</p><script>"होम पेज"</script>')
})
