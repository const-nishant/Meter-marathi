import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MicButton, errorText } from './MicButton'

describe('MicButton', () => {
  it('starts idle with a Hindi prompt', () => {
    const html = renderToStaticMarkup(<MicButton onRecorded={() => {}} />)

    expect(html).toContain('दबाकर रखें और बोलें')
    expect(html).toContain('lang="hi"')
    expect(html).not.toContain('disabled')
  })

  it('can be disabled while a reply is being checked', () => {
    const html = renderToStaticMarkup(<MicButton onRecorded={() => {}} disabled />)

    expect(html).toContain('disabled')
  })

  it('has a different message for each error', () => {
    const messages = Object.values(errorText)

    expect(new Set(messages).size).toBe(messages.length)
    expect(messages.every((text) => /[\u0900-\u097F]/.test(text))).toBe(true)
  })
})
