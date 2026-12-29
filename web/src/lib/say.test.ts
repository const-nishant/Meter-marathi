import { expect, it } from 'vitest'
import more from '../components/MoreLinks.astro?raw'
import page from '../pages/[...lang]/say.astro?raw'

it('is a Hindi page with the shared head and a title', () => {
  expect(page).toContain('<html lang="hi">')
  expect(page).toContain('<AppHead />')
  expect(page).toMatch(/<title>[^<]+: मीटर मराठी<\/title>/)
})

it('is linked from the home page', () => {
  expect(more).toContain('href="/say/"')
})

it('says who receives the recording, what is not saved, and that it can be wrong', () => {
  const privacy = page.match(/<p class="privacy">([\s\S]*?)<\/p>/)?.[1]

  expect(privacy).toContain('Sarvam AI')
  expect(privacy).toMatch(/सेव\s+नहीं\s+करते/)
  expect(privacy).toContain('गलती हो सकती है')
})
