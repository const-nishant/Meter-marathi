import type { Turn } from '../../../shared/types'

// Every hint ends with a word from the examples, such as: «समोर» मतलब सामने।
const HINT_WORD = /«(.+?)» मतलब (.+?)।?$/

export function wordOf({ hintHi, examples }: Turn) {
  const [, word, meaning] = hintHi.match(HINT_WORD)!
  return { word, meaning, example: examples.find((example) => example.includes(word))! }
}
