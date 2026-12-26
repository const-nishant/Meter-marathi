import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import lesson from '../../../lessons/destination.json'
import { Drill, turnErrorText } from './Drill'

describe('Drill', () => {
  it('starts at the first line with the mic ready', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toContain(lesson.turns[0].line)
    expect(html).not.toContain(lesson.turns[1].line)
    expect(html).toContain(`1 / ${lesson.turns.length}`)
    expect(html).toContain('class="mic-button"')
    expect(html).not.toContain('disabled')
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
