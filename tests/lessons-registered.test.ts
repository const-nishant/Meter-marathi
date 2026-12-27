/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest'
import type { Lesson } from '../shared/types'
import { findTurn } from '../worker/lessons'

const lessons = Object.values(
  import.meta.glob<Lesson>('../lessons/*.json', { eager: true, import: 'default' }),
)

describe.each(lessons)('lesson $id', (lesson) => {
  it('has every turn known to the Worker', () => {
    for (const turn of lesson.turns) {
      expect(findTurn(lesson.id, turn.id)).toEqual(turn)
    }
  })
})
