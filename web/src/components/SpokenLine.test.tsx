import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SpokenLine } from './SpokenLine'

const line = 'दादा, रिक्षा रिकामी आहे का?'
const html = (word: number) => renderToStaticMarkup(<SpokenLine line={line} word={word} />)
const copy = (marked: string) =>
  `${line}<span class="spoken-copy" aria-hidden="true">${marked}</span>`

describe('SpokenLine', () => {
  it('is only the line while no word is spoken', () => {
    expect(html(-1)).toBe(line)
  })

  it('leaves the line whole and marks the word on a hidden copy', () => {
    expect(html(0)).toBe(copy('<mark>दादा,</mark> रिक्षा रिकामी आहे का?'))
    expect(html(2)).toBe(copy('दादा, रिक्षा <mark>रिकामी</mark> आहे का?'))
    expect(html(4)).toBe(copy('दादा, रिक्षा रिकामी आहे <mark>का?</mark>'))
  })
})
