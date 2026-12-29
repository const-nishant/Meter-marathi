import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import head from '../components/AppHead.astro?raw'
import daily from '../pages/[...lang]/daily.astro?raw'
import drill from '../pages/[...lang]/drill/[...lesson].astro?raw'
import home from '../pages/[...lang]/index.astro?raw'
import phrases from '../pages/[...lang]/phrases.astro?raw'
import practice from '../pages/[...lang]/practice.astro?raw'
import read from '../pages/[...lang]/read.astro?raw'

const file = (path: string) => new URL(`../../public${path}`, import.meta.url)
const pngSize = (path: string) => {
  const png = readFileSync(file(path))
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

describe('manifest', () => {
  const manifest = JSON.parse(readFileSync(file('/manifest.webmanifest'), 'utf8'))

  it('has what Chrome on Android needs to install the site', () => {
    expect(manifest).toMatchObject({
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      lang: 'hi',
    })
    expect(manifest.name).toContain(manifest.short_name)
    expect(manifest).not.toHaveProperty('prefer_related_applications')
  })

  it('has icons of the sizes it promises, with a separate maskable one', () => {
    const icons: { src: string; sizes: string; purpose?: string }[] = manifest.icons

    expect(icons.map(({ sizes, purpose }) => [sizes, purpose])).toEqual([
      ['192x192', undefined],
      ['512x512', undefined],
      ['512x512', 'maskable'],
    ])
    for (const { src, sizes } of icons) expect(pngSize(src)).toBe(sizes)
  })

  it('uses the same colour as the page head', () => {
    expect(head).toContain(`name="theme-color" content="${manifest.theme_color}"`)
  })
})

describe('page head', () => {
  it('links the manifest and icons that exist', () => {
    const links = [...head.matchAll(/href="([^"]+)"/g)].map(([, href]) => href)

    expect(links).toContain('/manifest.webmanifest')
    expect(links.filter((href) => !existsSync(file(href)))).toEqual([])
    expect(head).toContain('rel="apple-touch-icon"')
    expect(pngSize('/apple-touch-icon.png')).toBe('180x180')
  })

  it('keeps the install bar of the browser off every page', () => {
    expect(head).toMatch(/'beforeinstallprompt', \(event\) => event\.preventDefault\(\)/)
  })

  it.each([
    ['home', home],
    ['drill', drill],
    ['practice', practice],
    ['phrases', phrases],
    ['daily', daily],
    ['read', read],
  ])('is shared by the %s page', (_name, page) => {
    expect(page).toContain('<AppHead />')
    expect(page).not.toMatch(/rel="icon"|theme-color/)
  })
})

describe('home page', () => {
  it('offers the install below the start button and the lessons', () => {
    expect(home.indexOf('<InstallApp />')).toBeGreaterThan(home.indexOf('lessons.map('))
  })
})
