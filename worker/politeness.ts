import type { Lang } from '../shared/languages.ts'
import { texts } from './language.ts'

// Ways of speaking to someone that are too familiar for a passenger, with the respectful word.
// Left out: «जा» is the same in both, «ये» is also Hindi for "this", «चढ» is also a slope.
const RESPECTFUL = new Map([
  ['तू', 'तुम्ही'],
  ['तुला', 'तुम्हाला'],
  ['तुझा', 'तुमचा'],
  ['तुझी', 'तुमची'],
  ['तुझं', 'तुमचं'],
  ['तुझे', 'तुमचे'],
  ['तुझ्या', 'तुमच्या'],
  ['थांब', 'थांबा'],
  ['चल', 'चला'],
  ['बघ', 'बघा'],
  ['ऐक', 'ऐका'],
  ['सांग', 'सांगा'],
  ['दे', 'द्या'],
  ['घे', 'घ्या'],
  ['उतर', 'उतरा'],
])

// «बस» also means a bus or "enough", so it counts only as "sit", after one of these.
const BEFORE_SIT = new Set(['हो', 'या', 'चल', 'चला', 'आत', 'इथे', 'नीट'])

const NO = new Set(['नाही', 'नको', 'नाय'])

export function politeTip(reply: string, lang: Lang = 'hi'): string | null {
  const words = reply.match(/[\p{L}\p{M}]+/gu) ?? []
  const sit = words.at(-1) === 'बस' && BEFORE_SIT.has(words.at(-2) ?? '')
  const familiar = sit ? 'बस' : words.find((w) => RESPECTFUL.has(w))
  if (familiar) {
    const polite = RESPECTFUL.get(familiar) ?? 'बसा'
    return texts[lang].respect.replace('{familiar}', familiar).replace('{polite}', polite)
  }
  if (words.length && words.every((w) => NO.has(w))) {
    return texts[lang].softNo
  }
  return null
}
