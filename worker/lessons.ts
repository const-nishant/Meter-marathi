import bargaining from '../lessons/bargaining.json'
import cng from '../lessons/cng.json'
import destination from '../lessons/destination.json'
import help from '../lessons/help.json'
import payment from '../lessons/payment.json'
import route from '../lessons/route.json'
import surprise from '../lessons/surprise.json'
import type { Lesson, Turn } from '../shared/types'

// Add each new lesson here: the Worker cannot read the lessons folder at run time.
const lessons: Lesson[] = [destination, route, payment, cng, help, bargaining, surprise]

export function findTurn(lessonId: unknown, turnId: unknown): Turn | undefined {
  return lessons.find(({ id }) => id === lessonId)?.turns.find(({ id }) => id === turnId)
}
