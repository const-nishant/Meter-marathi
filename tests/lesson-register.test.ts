import { expect, it } from 'vitest'
import { findTurn } from '../worker/lessons'
import type { Lesson } from '../shared/types'

const files = import.meta.glob<Lesson>('../lessons/*.json', { eager: true, import: 'default' })

it('can judge every line of every lesson', () => {
  for (const lesson of Object.values(files)) {
    for (const turn of lesson.turns) {
      expect(findTurn(lesson.id, turn.id), `${lesson.id}/${turn.id}`).toEqual(turn)
    }
  }
})
