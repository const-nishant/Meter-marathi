import { defineMiddleware } from 'astro:middleware'
import { isLang } from '../../shared/languages'
import { translatePage, useLanguage } from './lib/local'

// Runs once for each page while the site is built, one page after another.
export const onRequest = defineMiddleware(async ({ params }, next) => {
  const lang = isLang(params.lang) ? params.lang : 'hi'
  useLanguage(lang)
  const page = await next()
  if (!page.headers.get('content-type')?.includes('text/html')) return page
  return new Response(translatePage(await page.text(), lang), page)
})
