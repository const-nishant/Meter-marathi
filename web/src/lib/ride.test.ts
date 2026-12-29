import { afterEach, describe, expect, it, vi } from 'vitest'
import { findTurn } from '../../../worker/lessons'
import { lessons } from './lessons'
import { readProgress } from './progress'
import { fullRide, saveRide } from './ride'

const { lesson, sources } = fullRide(lessons.map((entry) => entry.lesson))

afterEach(() => vi.unstubAllGlobals())

describe('the full ride', () => {
  it('goes from pickup to payment, using lines the Worker can judge', () => {
    expect(sources.map((source) => source.lessonId)).toEqual(
      expect.arrayContaining(['destination', 'route', 'payment']),
    )
    expect(sources[0].lessonId).toBe('destination')
    expect(sources.at(-1)!.lessonId).toBe('payment')
    sources.forEach(({ lessonId, turnId }, i) => {
      expect(findTurn(lessonId, turnId)?.line).toBe(lesson.turns[i].line)
    })
  })

  it('has its own id for every line', () => {
    expect(new Set(lesson.turns.map((turn) => turn.id)).size).toBe(lesson.turns.length)
  })

  it('saves each line under the lesson it came from, and keeps the others', () => {
    let saved = JSON.stringify({ route: { t2: 'retry' } })
    vi.stubGlobal('localStorage', {
      getItem: () => saved,
      setItem: (_key: string, value: string) => (saved = value),
    })

    saveRide(sources, sources.map(() => ({ outcome: 'first', sayThis: '' })))

    expect(readProgress().route).toMatchObject({ t1: 'first', t2: 'retry' })
    expect(readProgress().payment.t1).toBe('first')
    expect(readProgress().ride).toBeUndefined()
  })
})
