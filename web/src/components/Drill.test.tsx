import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import lesson from '../../../lessons/destination.json'
import { Drill, playFromStart, turnErrorText } from './Drill'

describe('Drill', () => {
  it('starts at the first line with the mic ready', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain(lesson.turns[0].line)
    expect(html).not.toContain(lesson.turns[1].line)
    expect(html).toContain(`1 / ${lesson.turns.length}`)
    expect(html).toContain('class="mic-button"')
    expect(html).not.toContain('disabled')
  })

  it('offers a slow replay next to the normal one', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain('▶ सुनें')
    expect(html).toContain('धीरे सुनें')
  })

  it('replays from the start at the chosen speed', () => {
    const play = vi.fn(async () => {})
    const audio = { playbackRate: 1, currentTime: 2, play }

    playFromStart(audio, 0.7)
    expect(audio).toMatchObject({ playbackRate: 0.7, currentTime: 0 })

    audio.currentTime = 2
    playFromStart(audio, 1)
    expect(audio).toMatchObject({ playbackRate: 1, currentTime: 0 })
    expect(play).toHaveBeenCalledTimes(2)
  })

  it('keeps the Hindi hint closed until the driver asks for it', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain('<details class="drill-hint"><summary>')
    expect(html).toContain(lesson.turns[0].hintHi)
    expect(html).not.toContain(lesson.turns[1].hintHi)
  })

  it('does not blame the internet when a reply takes too long', () => {
    expect(turnErrorText('timeout')).toBe(turnErrorText('stt_timeout'))
    expect(turnErrorText('timeout')).not.toBe(turnErrorText('network'))
  })

  it('has a Hindi message for every error, known or not', () => {
    const codes = ['network', 'stt_timeout', 'stt_failed', 'too_large', 'something_new']

    for (const code of codes) expect(turnErrorText(code)).toMatch(/[\u0900-\u097F]/)
  })
})
