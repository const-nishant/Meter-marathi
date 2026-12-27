import { useState } from 'react'
import type { Lesson } from '../../../shared/types'
import { Drill } from './Drill'

const another = { label: 'एक और अचानक सवाल', href: '/drill/surprise/' }

export function oneLine(lesson: Lesson, random = Math.random): Lesson {
  return { ...lesson, turns: [lesson.turns[Math.floor(random() * lesson.turns.length)]] }
}

export function Surprise({ lesson }: { lesson: Lesson }) {
  const [picked] = useState(() => oneLine(lesson))
  return <Drill lesson={picked} nextLesson={another} />
}
