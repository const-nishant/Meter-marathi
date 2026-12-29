import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Group, groupText } from './Group'
import page from '../pages/[...lang]/group.astro?raw'

it('asks for a code and nothing else', () => {
  const html = renderToStaticMarkup(<Group lessons={[]} />)

  expect(html.match(/<input/g)).toHaveLength(1)
  expect(html).toContain('ग्रुप कोड')
})

it('shows the totals in Hindi', () => {
  expect(groupText({ drivers: 3, said: 20 })).toBe('इस ग्रुप में 3 चालक, कुल 20 वाक्य सही बोले।')
})

it('says what is sent', () => {
  expect(page).toMatch(/कोड, एक रैंडम नंबर और सही वाक्यों की गिनती/)
})
