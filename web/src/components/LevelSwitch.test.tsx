import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import lesson from '../../../lessons/destination.json'
import { Drill } from './Drill'
import { LevelSwitch } from './LevelSwitch'

describe('LevelSwitch', () => {
  it('is a named group of two buttons with one pressed', () => {
    const html = renderToStaticMarkup(<LevelSwitch level="confident" onChange={() => {}} />)

    expect(html).toMatch(/role="group" aria-label="[\u0900-\u097F ]+"/)
    expect(html).toMatch(/aria-pressed="false"[^>]*>आसान</)
    expect(html).toMatch(/aria-pressed="true"[^>]*>मुश्किल</)
  })

  it('is at the top of the drill, on beginner', () => {
    const html = renderToStaticMarkup(<Drill lesson={lesson} />)

    expect(html).toMatch(/aria-pressed="true"[^>]*>आसान</)
    expect(html.indexOf('aria-pressed')).toBeLessThan(html.indexOf(lesson.turns[0].line))
  })
})
