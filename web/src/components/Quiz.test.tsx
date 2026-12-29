import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Quiz, QuizAnswer, score } from './Quiz'

const item = { line: 'भाडं किती होईल?', audio: '/a.mp3', topic: 'money' }

it('hides the line until an icon is tapped', () => {
  const html = renderToStaticMarkup(<Quiz items={[item]} />)

  expect(html).toContain('▶ सुनें')
  expect(html).toContain('पैसे')
  expect(html).not.toContain(item.line)
})

it('shows the line and whether the tap was right', () => {
  const right = renderToStaticMarkup(<QuizAnswer item={item} picked="money" />)

  expect(right).toContain('सही')
  expect(right).toContain(item.line)
  expect(renderToStaticMarkup(<QuizAnswer item={item} picked="route" />)).toContain('पैसे की बात थी')
})

it('counts the right answers', () => {
  expect(score([item, item], ['money', 'route'])).toBe(1)
})
