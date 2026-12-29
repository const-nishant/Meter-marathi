// Used only while the site is built, so no phone downloads every language.
import { createHash } from 'node:crypto'
import { languages, type Lang } from '../../../shared/languages'
import type { Lesson } from '../../../shared/types'
import { currentLang, htmlLang, link, t, type Local } from './i18n'

export interface Dictionary {
  // Used by the scripts on the page as well. Everything in `page` is only in the built HTML.
  app: Record<string, string>
  page: Record<string, string>
  // By lesson and turn: what the passenger's line, the first reply and the hint say.
  lessons: Record<string, { line: string; reply: string; hint?: string }>
}

const files = import.meta.glob<Dictionary>('../i18n/*.json', { eager: true, import: 'default' })

export const dictionary = (lang: Lang) => files[`../i18n/${lang}.json`]

export const everyLanguage = () =>
  Object.keys(languages).map((lang) => ({ params: { lang: lang === 'hi' ? undefined : lang } }))

export function useLanguage(lang: Lang) {
  const { app, page } = dictionary(lang)
  const local: Local = { lang, words: { ...page, ...app } }
  Object.assign(globalThis, { meterMarathi: local })
}

export function languageScript(lang: Lang) {
  const local: Local = { lang, words: dictionary(lang).app }
  return `globalThis.meterMarathi=${JSON.stringify(local)}`
}

// The address changes with the content, so a phone can keep the file for good.
const scriptUrl = (lang: Lang) =>
  `/i18n/${lang}.js?v=${createHash('sha256').update(languageScript(lang)).digest('hex').slice(0, 8)}`

export function localLesson(lesson: Lesson): Lesson {
  const words = dictionary(currentLang()).lessons
  return {
    ...lesson,
    turns: lesson.turns.map((turn) => {
      const { line, reply, hint } = words[`${lesson.id}/${turn.id}`]
      return { ...turn, hintHi: hint ?? turn.hintHi, meaning: line, replyMeaning: reply }
    }),
  }
}

export const localEntry = <T extends { lesson: Lesson; label: string; href: string }>(entry: T) => ({
  ...entry,
  lesson: localLesson(entry.lesson),
  label: t(entry.label),
  href: link(entry.href),
})

// The pages are written in Hindi. This puts a built page into another language:
// its text, its labels and its links.
export function translatePage(html: string, lang: Lang) {
  if (lang === 'hi') return html
  const say = (text: string) => {
    const [, before, words, after] = text.match(/^(\s*)([\s\S]*?)(\s*)$/)!
    const hindi = words.replace(/\s+/g, ' ')
    const whole = t(hindi)
    // A page title ends with the name of the app, so its two parts are looked up alone.
    const result = whole === hindi ? hindi.split(': ').map((part) => t(part)).join(': ') : whole
    return before + result + after
  }

  return html
    .replace(/(<(script|style)\b[\s\S]*?<\/\2>)|(<[^>]+>)|([^<]+)/g, (all, _raw, _name, tag, text) => {
      if (text) return say(text)
      if (!tag) return all
      return tag
        .replace(/ (aria-label|content)="([^"]*)"/g, (_: string, name: string, value: string) => ` ${name}="${say(value)}"`)
        .replace(/^(<a\b[^>]* href=")(\/[^"]*)"/, (whole: string, start: string, path: string) =>
          path === '/language/' || path.startsWith(`/${lang}/`) ? whole : `${start}/${lang}${path}"`,
        )
    })
    .replace('<html lang="hi"', `<html lang="${htmlLang(lang)}"`)
    .replace(/<head>/, `<head><script src="${scriptUrl(lang)}"></script>`)
}
