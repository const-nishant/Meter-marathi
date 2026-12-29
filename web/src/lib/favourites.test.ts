import { beforeEach, expect, it, vi } from 'vitest'
import { readFavourites, toggleFavourite } from './favourites'
import page from '../pages/[...lang]/phrases.astro?raw'

const saved = new Map<string, string>()
beforeEach(() => {
  saved.clear()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
})

it('adds a phrase, then takes it away', () => {
  expect(toggleFavourite('route/t1')).toEqual(['route/t1'])
  expect(readFavourites()).toEqual(['route/t1'])
  expect(toggleFavourite('route/t1')).toEqual([])
})

it.each(['{', '{"a":1}', '[1,null]'])('ignores damaged data %s', (data) => {
  localStorage.setItem('favourites', data)

  expect(readFavourites()).toEqual([])
})

it('has a button on every phrase and one to show only the favourites', () => {
  expect(page).toContain('data-favourite={`${lesson.id}/${turn.id}`}')
  expect(page).toContain('id="only-favourites"')
})
