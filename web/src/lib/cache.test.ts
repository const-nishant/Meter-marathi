import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const headers = readFileSync(new URL('../../public/_headers', import.meta.url), 'utf8')

it('keeps the clips on the phone, but not for ever, since a clip can be corrected', () => {
  expect(headers).toMatch(/^\/audio\/\*\n\s+Cache-Control: public, max-age=86400, stale-while-revalidate=\d+$/m)
})

it('keeps the built files for good, since a changed file gets a new name', () => {
  expect(headers).toMatch(/^\/_astro\/\*\n\s+Cache-Control: public, max-age=31536000, immutable$/m)
})
