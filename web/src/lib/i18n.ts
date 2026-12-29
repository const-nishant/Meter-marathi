import type { Lang } from '../../../shared/languages'

// Set by /i18n/<language>.js before any other script runs. Hindi is what the code is
// written in, so a Hindi page loads nothing extra.
export interface Local {
  lang: Lang
  words: Record<string, string>
}

const local = () => (globalThis as { meterMarathi?: Local }).meterMarathi

export const currentLang = (): Lang => local()?.lang ?? 'hi'

// The web's code for Odia differs from the one Sarvam uses.
export const htmlLang = (lang = currentLang()) => (lang === 'od' ? 'or' : lang)

// Takes the Hindi text and gives it in the driver's language. {name} is filled in from values.
export function t(hindi: string, values: Record<string, string | number> = {}) {
  const text = local()?.words[hindi] ?? hindi
  return text.replace(/\{(\w+)\}/g, (_all, name) => String(values[name]))
}

export const link = (path: string) => (currentLang() === 'hi' ? path : `/${currentLang()}${path}`)

// Where to go when the page is not in the saved language. Runs inline in the page head,
// so it cannot use anything outside itself.
export function languageRedirect(saved: string | null, path: string, others: string[]) {
  if (path === '/language/') return null
  if (!saved) return path === '/' ? '/language/' : null
  const first = path.split('/')[1]
  const here = others.includes(first) ? first : 'hi'
  if (saved === here || (saved !== 'hi' && !others.includes(saved))) return null
  const rest = here === 'hi' ? path : path.slice(here.length + 1)
  return (saved === 'hi' ? '' : `/${saved}`) + rest
}
