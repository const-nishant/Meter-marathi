import type { Lesson } from '../../../shared/types'
import type { LineResult } from './drill'

const KEY = 'progress'

// Lesson id, then turn id, then how that line went last time.
export type Progress = Record<string, Record<string, LineResult['outcome']>>

export function readProgress(): Progress {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? (saved as Progress) : {}
  } catch {
    return {}
  }
}

// Stays on the phone. If it cannot be saved, the drill works the same.
function saveLines(lessonId: string, lines: Progress[string]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readProgress(), [lessonId]: lines }))
  } catch {}
}

export function saveProgress(lesson: Lesson, results: LineResult[]) {
  saveLines(
    lesson.id,
    // A surprise run asks one line, so what was saved for the others stays.
    {
      ...readProgress()[lesson.id],
      ...Object.fromEntries(lesson.turns.map(({ id }, i) => [id, results[i].outcome])),
    },
  )
}

export function saveLine(lessonId: string, turnId: string, outcome: LineResult['outcome']) {
  saveLines(lessonId, { ...readProgress()[lessonId], [turnId]: outcome })
}

// A phrase said right in practice counts as right, so it leaves the practice list.
export function savePractised(lessonId: string, turnId: string) {
  saveLines(lessonId, { ...readProgress()[lessonId], [turnId]: 'first' })
}
