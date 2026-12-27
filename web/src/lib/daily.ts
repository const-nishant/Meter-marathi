import type { Lesson } from '../../../shared/types'
import type { Phrase } from './practice'

const DAY_MS = 86_400_000

// The date on the phone, as a count of days. Counted in UTC, where every day has 24 hours.
export function dayNumber(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS
}

// The first line of every lesson, then the second ones, so the topic changes from day to day.
export function dailyLines(lessons: Lesson[]): Phrase[] {
  return lessons
    .flatMap(({ id, turns }) => turns.map((turn, i) => ({ i, lessonId: id, turn })))
    .sort((a, b) => a.i - b.i)
    .map(({ lessonId, turn }) => ({ lessonId, turn }))
}

// Goes through the whole list, one item a day, and starts again.
export function pickDaily<T>(items: ArrayLike<T>, day: number): T {
  return items[day % items.length]
}

// Runs now, and again when the page comes back, which can be on another day.
export function whenShown(run: () => void) {
  const onVisible = () => {
    if (!document.hidden) run()
  }
  run()
  window.addEventListener('pageshow', run)
  document.addEventListener('visibilitychange', onVisible)
  return () => {
    window.removeEventListener('pageshow', run)
    document.removeEventListener('visibilitychange', onVisible)
  }
}
