import type { APIRoute } from 'astro'
import type { Lang } from '../../../../shared/languages'
import { everyLanguage, languageScript } from '../../lib/local'

export const getStaticPaths = () => everyLanguage().filter(({ params }) => params.lang)

export const GET: APIRoute = ({ params }) =>
  new Response(languageScript(params.lang as Lang), {
    headers: { 'content-type': 'text/javascript' },
  })
