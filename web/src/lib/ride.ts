import type { Lesson } from '../../../shared/types'
import type { LineResult } from './drill'
import { saveLine } from './progress'

export interface Source {
  lessonId: string
  turnId: string
}

// One ride, from pickup to payment, made of lines from the lessons.
const stops: [lessonId: string, turnIds: string[]][] = [
  ['destination', ['t1', 't2', 't4', 't5']],
  ['route', ['t1', 't3', 't4']],
  ['payment', ['t1', 't3', 't4']],
]

export function fullRide(lessons: Lesson[]) {
  const sources: Source[] = stops.flatMap(([lessonId, turnIds]) =>
    turnIds.map((turnId) => ({ lessonId, turnId })),
  )
  const turns = sources.map(({ lessonId, turnId }) => {
    const turn = lessons.find(({ id }) => id === lessonId)!.turns.find(({ id }) => id === turnId)!
    // Two lessons both have a t1, and each line here needs its own id.
    return { ...turn, id: `${lessonId}-${turnId}` }
  })
  const lesson: Lesson = { id: 'ride', title: 'पूरी सवारी', turns }

  return { lesson, sources }
}

export function saveRide(sources: Source[], results: LineResult[]) {
  sources.forEach(({ lessonId, turnId }, i) => saveLine(lessonId, turnId, results[i].outcome))
}
