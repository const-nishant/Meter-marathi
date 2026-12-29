import { expect, it } from 'vitest'
import { cardLines, cardStats } from './card'

const lessons = [
  { id: 'a', title: 'अ', turns: [{ id: 't1' }, { id: 't2' }] },
  { id: 'b', title: 'ब', turns: [{ id: 't1' }, { id: 't2' }] },
] as never

it('counts the lines said right and the lessons finished', () => {
  const progress = { a: { t1: 'first', t2: 'retry' }, b: { t1: 'missed' }, gone: { t9: 'first' } } as never

  expect(cardStats(progress, lessons, 3)).toEqual({ said: 2, total: 4, lessons: 1, days: 3 })
})

it('writes the card in Hindi without a name', () => {
  expect(cardLines({ said: 2, total: 3, lessons: 1, days: 3 })).toEqual([
    'मेरी मराठी',
    '3 में से 2 वाक्य सही बोले',
    '1 अभ्यास पूरे किए',
    'लगातार 3 दिन',
  ])
})

it('leaves out the days when there is no streak', () => {
  expect(cardLines({ said: 0, total: 3, lessons: 0, days: 0 })).toHaveLength(3)
})
