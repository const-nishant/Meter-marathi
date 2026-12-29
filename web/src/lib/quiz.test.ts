import { describe, expect, it } from 'vitest'
import { topics, quizItems, pickRound } from './quiz'
import { lessons } from './lessons'

it('asks only lines that exist, each with one of the icons', () => {
  for (const { lessonId, turnId, topic } of quizItems) {
    const turn = lessons.find((entry) => entry.lesson.id === lessonId)?.lesson.turns.find((t) => t.id === turnId)

    expect(turn, `${lessonId}/${turnId}`).toBeTruthy()
    expect(topics.map((t) => t.id)).toContain(topic)
  }
})

describe('a round', () => {
  it('has five different lines', () => {
    const round = pickRound(Math.random)

    expect(new Set(round.map((item) => `${item.lessonId}/${item.turnId}`)).size).toBe(5)
  })
})
