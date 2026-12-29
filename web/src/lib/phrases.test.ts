import { expect, it } from 'vitest'
import page from '../pages/[...lang]/phrases.astro?raw'

it('is a Hindi page that marks the Marathi', () => {
  expect(page).toContain('<html lang="hi">')
  expect(page).toMatch(/<h3 [^>]*lang="mr"[^>]*>\{turn\.line\}/)
  expect(page).toMatch(/<ul [^>]*lang="mr"[^>]*>\s*\{turn\.examples\.map/)
  expect(page).toContain('{turn.hintHi}')
})

it('has a link to the start of each lesson', () => {
  expect(page).toContain('href={`#${lesson.id}`}')
  expect(page).toContain('<section id={lesson.id}')
})

it('needs no React', () => {
  expect(page).not.toContain('client:')
})

it('links to the daily question and the home page', () => {
  expect(page).toContain('href="/daily/"')
  expect(page).toContain('href="/"')
})
