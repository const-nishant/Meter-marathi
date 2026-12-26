import destination from '../lessons/destination.json'
import type { Lesson, Turn } from '../shared/types'

// Add each new lesson here: the Worker cannot read the lessons folder at run time.
const lessons: Lesson[] = [destination]

export function findTurn(lessonId: unknown, turnId: unknown): Turn | undefined {
  return lessons.find(({ id }) => id === lessonId)?.turns.find(({ id }) => id === turnId)
}
