import { describe, expect, it } from 'vitest'
import lesson from '../../../lessons/surprise.json'
import { oneLine } from './Surprise'

describe('surprise', () => {
  it('asks one line, picked at random', () => {
    expect(oneLine(lesson, () => 0).turns).toEqual([lesson.turns[0]])
    expect(oneLine(lesson, () => 0.999).turns).toEqual([lesson.turns.at(-1)])
  })

  it('stays the same lesson, so the reply is judged and saved as usual', () => {
    expect(oneLine(lesson, () => 0).id).toBe('surprise')
  })
})
