import { afterEach, expect, it, vi } from 'vitest'
import { currentLang, languageRedirect, link, t } from './i18n'

const tamil = () =>
  vi.stubGlobal('meterMarathi', { lang: 'ta', words: { 'सवाल {n}': 'கேள்வி {n}' } })

afterEach(() => vi.unstubAllGlobals())

it('shows the Hindi in the code until another language is loaded', () => {
  expect(currentLang()).toBe('hi')
  expect(t('सवाल {n}', { n: 2 })).toBe('सवाल 2')
  expect(link('/drill/')).toBe('/drill/')

  tamil()
  expect(currentLang()).toBe('ta')
  expect(t('सवाल {n}', { n: 2 })).toBe('கேள்வி 2')
  expect(t('नया')).toBe('नया')
  expect(link('/drill/')).toBe('/ta/drill/')
})

it.each([
  // First visit: choose a language on the home page, but never lose a shared link.
  [null, '/', '/language/'],
  [null, '/say/', null],
  [null, '/ta/', null],
  // Later visits open in the saved language.
  ['ta', '/', '/ta/'],
  ['ta', '/drill/route/', '/ta/drill/route/'],
  ['ta', '/ta/drill/', null],
  ['ta', '/bn/say/', '/ta/say/'],
  ['hi', '/', null],
  ['hi', '/ta/say/', '/say/'],
  // Changing it is always possible, and a damaged value is ignored.
  ['ta', '/language/', null],
  ['xx', '/say/', null],
])('with %s saved, %s goes to %s', (saved, path, to) => {
  expect(languageRedirect(saved, path, ['bn', 'ta'])).toBe(to)
})
