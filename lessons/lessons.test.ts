import { describe, expect, it } from 'vitest'
import type { Lesson } from '../shared/types'

const files = import.meta.glob<Lesson>('./*.json', { eager: true, import: 'default' })
const devanagari = /[\u0900-\u097F]/

it('has a destination lesson', () => {
  expect(Object.keys(files)).toContain('./destination.json')
})

it('has eleven lessons', () => {
  expect(Object.keys(files)).toHaveLength(11)
})

// First-person verbs that show the speaker is a man or a woman, such as घेतो and घेते.
it('gives bargaining replies that any driver can say', () => {
  const replies = files['./bargaining.json']?.turns.flatMap((turn) => turn.examples) ?? []

  expect(replies.length).toBeGreaterThan(0)
  for (const reply of replies) expect(reply).not.toMatch(/(तो|ते|तोय|तेय)(?![\p{L}\p{M}])/u)
})

describe.each(Object.entries(files))('%s', (path, lesson) => {
  it('has only the contract fields', () => {
    expect(Object.keys(lesson).sort()).toEqual(['id', 'title', 'turns'])
    for (const turn of lesson.turns) {
      expect(Object.keys(turn).sort()).toEqual(['audio', 'examples', 'hintHi', 'id', 'line'])
    }
  })

  it('has an id that matches its file name', () => {
    expect(path).toBe(`./${lesson.id}.json`)
  })

  it('has turns with unique ids', () => {
    const ids = lesson.turns.map((turn) => turn.id)

    expect(ids.length).toBeGreaterThan(0)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has text in Devanagari', () => {
    expect(lesson.title).toMatch(devanagari)
    for (const turn of lesson.turns) {
      expect(turn.line).toMatch(devanagari)
      expect(turn.hintHi).toMatch(devanagari)
    }
  })

  it('has at least two different example replies per turn', () => {
    for (const { examples } of lesson.turns) {
      expect(new Set(examples).size).toBeGreaterThanOrEqual(2)
      for (const example of examples) expect(example).toMatch(devanagari)
    }
  })

  it('explains words that are in the example replies', () => {
    for (const { examples, hintHi } of lesson.turns) {
      const word = hintHi.match(/«(.+?)»/)?.[1]

      expect(word).toBeTruthy()
      expect(examples.join('\n')).toContain(word)
    }
  })

  it('points each turn at its own audio file', () => {
    for (const turn of lesson.turns) {
      expect(turn.audio).toBe(`/audio/${lesson.id}/${turn.id}.mp3`)
    }
  })
})
