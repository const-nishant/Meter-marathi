import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { createPlayer } from './Drill'
import { Say, SayResult, sayErrorText } from './Say'

const result = { heard: 'मीटर से चलेंगे।', marathi: 'मीटरने जाऊया.', audio: 'data:,' }
const show = (change = {}) =>
  renderToStaticMarkup(<SayResult result={{ ...result, ...change }} player={createPlayer()} />)

describe('Say', () => {
  it('starts with the mic and no result', () => {
    const html = renderToStaticMarkup(<Say />)

    expect(html).toContain('class="mic-button"')
    expect(html).not.toContain('disabled')
    expect(html).not.toContain('lang="mr"')
  })
})

describe('SayResult', () => {
  it('shows what was heard and the Marathi to say', () => {
    const html = show()

    expect(html).toContain('मीटर से चलेंगे।')
    expect(html).toMatch(/lang="mr"[^>]*>मीटरने जाऊया\.</)
  })

  it('plays the Marathi at normal and slow speed', () => {
    expect(show()).toContain('▶ सुनें</button>')
    expect(show()).toContain('धीरे सुनें</button>')
  })

  it('still shows the Marathi when there is no audio', () => {
    const html = show({ audio: null })

    expect(html).toContain('मीटरने जाऊया.')
    expect(html).not.toContain('<button')
  })
})

describe('sayErrorText', () => {
  const unknown = sayErrorText('something_new')

  it.each([
    'not_heard',
    'stt_failed',
    'stt_timeout',
    'timeout',
    'translate_failed',
    'too_large',
    'rate_limited',
    'network',
  ])('has its own Hindi text for %s', (code) => {
    expect(sayErrorText(code)).toMatch(/[\u0900-\u097F]/)
    expect(sayErrorText(code)).not.toBe(unknown)
  })

  it('has a Hindi text for any other error', () => {
    expect(unknown).toMatch(/[\u0900-\u097F]/)
  })
})
