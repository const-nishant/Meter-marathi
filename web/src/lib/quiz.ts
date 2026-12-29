export const topics = [
  { id: 'place', icon: '📍', label: 'जगह' },
  { id: 'route', icon: '🛣️', label: 'रास्ता' },
  { id: 'money', icon: '💰', label: 'पैसे' },
  { id: 'bag', icon: '🧳', label: 'सामान' },
  { id: 'time', icon: '⏱️', label: 'समय' },
] as const

export type Topic = (typeof topics)[number]['id']

// Picked by hand: each line is clearly about one thing.
const lines: [lessonId: string, turnId: string, topic: Topic][] = [
  ['destination', 't2', 'place'],
  ['destination', 't4', 'money'],
  ['route', 't1', 'route'],
  ['route', 't2', 'route'],
  ['route', 't3', 'route'],
  ['payment', 't1', 'money'],
  ['payment', 't2', 'money'],
  ['payment', 't3', 'money'],
  ['help', 't1', 'bag'],
  ['cng', 't2', 'time'],
  ['surprise', 't8', 'bag'],
]

export const quizItems = lines.map(([lessonId, turnId, topic]) => ({ lessonId, turnId, topic }))

const ROUND = 5

export function pickRound(random: () => number) {
  const left = [...quizItems]
  return Array.from(
    { length: ROUND },
    () => left.splice(Math.floor(random() * left.length), 1)[0],
  )
}
