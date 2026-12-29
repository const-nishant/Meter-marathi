import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { panicPhrases } from './panic'
import page from '../pages/[...lang]/panic.astro?raw'
import more from '../components/MoreLinks.astro?raw'

it('has the phrases for getting help, each with its Hindi meaning', () => {
  const said = panicPhrases.map((phrase) => phrase.mr)

  expect(said).toContain('मला मदत हवी आहे.')
  expect(said).toContain('कृपया पोलिसांना बोलवा.')
  for (const { mr, hi } of panicPhrases) expect(mr && hi).toBeTruthy()
})

it('ships a clip for every phrase, so one tap works without a server call', () => {
  for (const { audio } of panicPhrases) {
    expect(existsSync(new URL(`../../public${audio}`, import.meta.url)), audio).toBe(true)
  }
})

it('plays a phrase with one tap and is linked from the home page', () => {
  expect(page).toContain('data-audio={audio}')
  expect(page).toContain('playClips(')
  expect(more).toContain('href="/panic/"')
})
