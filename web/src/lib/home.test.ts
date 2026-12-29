import { expect, it } from 'vitest'
import more from '../components/MoreLinks.astro?raw'
import { REPORT_LABEL } from '../components/ReportButton'
import page from '../pages/[...lang]/index.astro?raw'
import screen from '../pages/[...lang]/read.astro?raw'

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

it('keeps the phrase practice link hidden until there is something to practise', () => {
  expect(page).toMatch(/<a [^>]*href="\/practice\/" hidden>/)
  expect(page).toContain('weakPhrases(readProgress()')
})

it('links to the daily question and the phrases between the start button and the lessons', () => {
  const at = page.indexOf('<MoreLinks />')

  expect(at).toBeGreaterThan(page.indexOf('href="/drill/"'))
  expect(at).toBeLessThan(page.indexOf('lessons.map('))
  expect(more).toContain('href="/daily/"')
  expect(more).toContain('href="/phrases/"')
  expect(more).toContain('href="/read/"')
})

it('has the word of the day below the lessons', () => {
  expect(page.indexOf('<DailyWord />')).toBeGreaterThan(page.indexOf('lessons.map('))
})

it('says who receives the recording and what is and is not saved', () => {
  const privacy = page.match(/<p class="privacy">([\s\S]*?)<\/p>/)?.[1]

  expect(privacy).toContain('Sarvam AI')
  expect(privacy).toContain('सेव नहीं करते')
  expect(privacy).toMatch(/रैंडम नंबर.*नतीजा.*सेव करते हैं/)
})

it('says that a sign photo goes to Sarvam', () => {
  expect(screen).toMatch(/फ़ोटो.*Sarvam AI/)
  expect(screen).toContain('हम फ़ोटो सेव नहीं करते')
  // Sarvam's Document AI keeps uploads for 45 days by default.
  expect(screen).toMatch(/Sarvam[^<]*45 दिन/)
})

it('says that a report is saved with the random number', () => {
  const privacy = page.match(/<p class="privacy">([\s\S]*?)<\/p>/)?.[1]
  const report = privacy?.slice(privacy.indexOf(REPORT_LABEL))

  expect(privacy).toContain(`“${REPORT_LABEL}”`)
  expect(report).toMatch(/रैंडम नंबर.*सेव करते हैं/)
})

it('says that calls are counted under a changed code, not the address', () => {
  const privacy = page.match(/<p class="privacy">([\s\S]*?)<\/p>/)?.[1]

  expect(privacy).toMatch(/नेटवर्क पते से बना एक बदला हुआ कोड/)
})
