import { expect, it } from 'vitest'
import page from '../pages/index.astro?raw'

it('is a Hindi page with a real title and heading', () => {
  expect(page).toContain('<html lang="hi">')
  expect(page).toMatch(/<title>मीटर मराठी/)
  expect(page).toMatch(/<h1[^>]*>मीटर मराठी<\/h1>/)
  expect(page).toMatch(/<meta\s+name="description"/)
})

it('shows an example exchange and links to the drill', () => {
  expect(page).toContain('lang="mr"')
  expect(page).toContain('href="/drill/"')
})

it('lists the lessons under the start button', () => {
  expect(page.indexOf('lessons.map(')).toBeGreaterThan(page.indexOf('href="/drill/"'))
})

it('says who receives the recording and what is and is not saved', () => {
  const privacy = page.match(/<p class="privacy">([\s\S]*?)<\/p>/)?.[1]

  expect(privacy).toContain('Sarvam AI')
  expect(privacy).toContain('सेव नहीं करते')
  expect(privacy).toMatch(/रैंडम नंबर.*नतीजा.*सेव करते हैं/)
})
