import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ReadBoard, ReadResult } from './ReadBoard'

describe('ReadBoard', () => {
  it('opens the camera for one photo', () => {
    const html = renderToStaticMarkup(<ReadBoard />)

    expect(html).toContain('type="file"')
    expect(html).toContain('accept="image/*"')
    expect(html).toContain('capture="environment"')
    expect(html).toContain('बोर्ड की फ़ोटो लें')
  })

  it('shows the Marathi, the Hindi meaning and a button to hear it', () => {
    const html = renderToStaticMarkup(
      <ReadResult result={{ marathi: 'प्रवेश बंद', hindi: 'अंदर जाना मना है', audio: 'data:,' }} />,
    )

    expect(html).toContain('lang="mr"')
    expect(html).toContain('प्रवेश बंद')
    expect(html).toContain('अंदर जाना मना है')
    expect(html).toContain('▶ हिंदी में सुनें')
  })

  it('says so when there is no meaning', () => {
    const html = renderToStaticMarkup(
      <ReadResult result={{ marathi: 'प्रवेश बंद', hindi: null, audio: null }} />,
    )

    expect(html).toContain('मतलब अभी नहीं मिल पाया।')
    expect(html).not.toContain('<button')
  })
})
