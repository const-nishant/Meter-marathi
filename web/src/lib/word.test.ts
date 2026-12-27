import { describe, expect, it } from 'vitest'
import { dailyLines } from './daily'
import { lessons } from './lessons'
import { wordOf } from './word'

describe('wordOf', () => {
  it('takes the word, its meaning and an example that uses it', () => {
    const turn = {
      id: 't1',
      line: 'दादा, किती झाले?',
      audio: '/audio/x/t1.mp3',
      examples: ['हो.', 'मीटरप्रमाणे ऐंशी रुपये झाले.'],
      hintHi: 'बताएँ कि अस्सी रुपये हुए। «ऐंशी» मतलब अस्सी।',
    }

    expect(wordOf(turn)).toEqual({
      word: 'ऐंशी',
      meaning: 'अस्सी',
      example: 'मीटरप्रमाणे ऐंशी रुपये झाले.',
    })
  })

  const turns = dailyLines(lessons.map(({ lesson }) => lesson))

  it.each(turns)('finds one in $lessonId $turn.id', ({ turn }) => {
    const { word, meaning, example } = wordOf(turn)

    expect(turn.hintHi).toContain(`«${word}» मतलब ${meaning}`)
    expect(meaning).not.toMatch(/[«»।]/)
    expect(turn.examples).toContain(example)
    expect(example).toContain(word)
  })
})
