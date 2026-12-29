import { useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { pickRound } from '../lib/quiz'
import { Quiz } from './Quiz'

// Picks the five lines on the phone, so each visit is different.
export function QuizRound({ lessons }: { lessons: Lesson[] }) {
  const [items] = useState(() =>
    pickRound(Math.random).map(({ lessonId, turnId, topic }) => {
      const turn = lessons.find(({ id }) => id === lessonId)!.turns.find(({ id }) => id === turnId)!
      return { line: turn.line, audio: turn.audio, topic }
    }),
  )

  return <Quiz items={items} />
}
