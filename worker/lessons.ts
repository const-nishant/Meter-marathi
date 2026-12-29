import bargaining from '../lessons/bargaining.json'
import cng from '../lessons/cng.json'
import destination from '../lessons/destination.json'
import help from '../lessons/help.json'
import numbers from '../lessons/numbers.json'
import payment from '../lessons/payment.json'
import places from '../lessons/places.json'
import route from '../lessons/route.json'
import surprise from '../lessons/surprise.json'
import time from '../lessons/time.json'
import trouble from '../lessons/trouble.json'
import type { Lesson, Turn } from '../shared/types'

// Add each new lesson here: the Worker cannot read the lessons folder at run time.
const lessons: Lesson[] = [
  destination,
  route,
  payment,
  cng,
  help,
  bargaining,
  numbers,
  time,
  trouble,
  places,
  surprise,
]

export function findTurn(lessonId: unknown, turnId: unknown): Turn | undefined {
  return lessons.find(({ id }) => id === lessonId)?.turns.find(({ id }) => id === turnId)
}
