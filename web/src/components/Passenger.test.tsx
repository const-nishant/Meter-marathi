import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import lesson from '../../../lessons/destination.json'
import type { Level } from '../lib/level'
import { Passenger } from './Passenger'

const [turn] = lesson.turns
const SHOW_TEXT = 'लिखा हुआ देखें'

const passenger = (level: Level, { answered = false, available = true } = {}) =>
  renderToStaticMarkup(
    <Passenger
      turn={turn}
      level={level}
      answered={answered}
      audio={{ available, play: () => {} }}
    />,
  )

describe('Passenger', () => {
  it('shows a beginner the line and the Hindi hint', () => {
    const html = passenger('beginner')

    expect(html).toContain(turn.line)
    expect(html).toContain(turn.hintHi)
    expect(html).not.toContain(SHOW_TEXT)
  })

  it('lets a confident driver hear the line, not read it', () => {
    const html = passenger('confident')

    expect(html).toContain('▶ सुनें')
    expect(html).toContain('धीरे सुनें')
    expect(html).toContain(SHOW_TEXT)
    expect(html).not.toContain(turn.line)
    expect(html).not.toContain(turn.hintHi)
  })

  it.each([
    ['the line is answered', { answered: true }],
    ['the audio is missing', { available: false }],
  ])('shows a confident driver the text when %s', (_name, now) => {
    const html = passenger('confident', now)

    expect(html).toContain(turn.line)
    expect(html).not.toContain(SHOW_TEXT)
    expect(html).not.toContain(turn.hintHi)
  })
})
