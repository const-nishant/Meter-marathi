import { expect, it, vi } from 'vitest'
import { offerInstall } from './install'

const android =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'
const iphone = (end: string) =>
  `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${end}`
const safari = iphone('Version/26.2 Mobile/15E148 Safari/604.1')

function openPage({ userAgent = android, displayMode = 'browser', standalone = false } = {}) {
  const win = Object.assign(new EventTarget(), {
    navigator: { userAgent, standalone },
    matchMedia: (query: string) => ({ matches: query === `(display-mode: ${displayMode})` }),
  })
  const button = Object.assign(new EventTarget(), { hidden: true })
  const hint = { hidden: true }
  offerInstall(win as unknown as Window, button as unknown as HTMLElement, hint as HTMLElement)

  const prompt = vi.fn(async () => {})
  return {
    button,
    hint,
    prompt,
    canInstall: () => win.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })),
    installed: () => win.dispatchEvent(new Event('appinstalled')),
    tap: () => button.dispatchEvent(new Event('click')),
  }
}

it('shows the button only once the browser can install the site', () => {
  const page = openPage()
  expect(page.button.hidden).toBe(true)

  page.canInstall()

  expect(page.button.hidden).toBe(false)
  expect(page.hint.hidden).toBe(true)
  expect(page.prompt).not.toHaveBeenCalled()
})

it('opens the browser prompt once, and offers again only if the browser does', () => {
  const page = openPage()
  page.canInstall()
  page.tap()

  expect(page.prompt).toHaveBeenCalledOnce()
  expect(page.button.hidden).toBe(true)

  page.canInstall()
  expect(page.button.hidden).toBe(false)
})

it('hides the button after an install from the browser menu', () => {
  const page = openPage()
  page.canInstall()
  page.installed()

  expect(page.button.hidden).toBe(true)
})

it('shows the hint in iPhone Safari, which has no prompt', () => {
  const page = openPage({ userAgent: safari })

  expect(page.hint.hidden).toBe(false)
  expect(page.button.hidden).toBe(true)
})

it.each([
  ['Chrome', iphone('CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1')],
  ['Edge', iphone('Version/18.0 EdgiOS/143.0.3650.80 Mobile/15E148 Safari/604.1')],
  ['an in-app browser', iphone('Mobile/15E148 [FBAN/FBIOS;FBAV/540.0]')],
])('shows no Safari hint in %s on iPhone', (_name, userAgent) => {
  expect(openPage({ userAgent }).hint.hidden).toBe(true)
})

it.each([
  ['Android', { displayMode: 'standalone' }],
  ['iPhone', { userAgent: safari, displayMode: 'standalone' }],
  ['an older iPhone', { userAgent: safari, standalone: true }],
])('shows nothing when opened from the home screen on %s', (_name, options) => {
  const page = openPage(options)
  page.canInstall()

  expect(page.button.hidden).toBe(true)
  expect(page.hint.hidden).toBe(true)
})
