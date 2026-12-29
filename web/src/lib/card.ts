import type { Lesson } from '../../../shared/types'
import { t } from './i18n'
import type { Progress } from './progress'

export interface CardStats {
  said: number
  total: number
  lessons: number
  days: number
}

// Saved data can be old, so only lines that still exist are counted.
export function cardStats(progress: Progress, lessons: Lesson[], days: number): CardStats {
  const outcome = (lesson: Lesson, turnId: string) => progress[lesson.id]?.[turnId]
  const all = lessons.flatMap((lesson) => lesson.turns.map((turn) => outcome(lesson, turn.id)))

  return {
    said: all.filter((result) => result === 'first' || result === 'retry').length,
    total: all.length,
    lessons: lessons.filter((lesson) => lesson.turns.every((turn) => outcome(lesson, turn.id)))
      .length,
    days,
  }
}

export function cardLines({ said, total, lessons, days }: CardStats) {
  return [
    t('मेरी मराठी'),
    t('{total} में से {said} वाक्य सही बोले', { total, said }),
    t('{lessons} अभ्यास पूरे किए', { lessons }),
    ...(days > 0 ? [t('लगातार {days} दिन', { days })] : []),
  ]
}
