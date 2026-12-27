import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import cng from '../../../lessons/cng.json'
import destination from '../../../lessons/destination.json'
import { Finish, Practice } from './Practice'

const practice = (saved: string | null) => {
  vi.stubGlobal('localStorage', { getItem: () => saved })
  return renderToStaticMarkup(<Practice lessons={[destination, cng]} />)
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Practice', () => {
  it('shows one phrase: the passenger line, what to say, and the mic', () => {
    const [t1, t2] = cng.turns
    const html = practice(JSON.stringify({ cng: { t1: 'retry', t2: 'missed' } }))

    expect(html).toContain('1 / 2')
    expect(html).toContain(t2.line)
    expect(html).toContain('▶ सुनें')
    expect(html).toContain(t2.examples[0])
    expect(html).toContain('class="mic-button"')
    expect(html).not.toContain(t1.line)
  })

  it('lets the driver skip a phrase from the start', () => {
    expect(practice(JSON.stringify({ cng: { t1: 'missed' } }))).toContain('आगे बढ़ें</button>')
  })

  it.each([null, 'not json', '{"cng":{"t1":"first"}}', '{"gone":{"t1":"missed"},"cng":null}'])(
    'offers a lesson when there is nothing to practise in %s',
    (saved) => {
      const html = practice(saved)

      expect(html).toContain('href="/drill/"')
      expect(html).toContain('href="/"')
      expect(html).not.toContain('mic-button')
    },
  )
})

describe('Finish', () => {
  const finish = (right: number, total: number) =>
    renderToStaticMarkup(<Finish right={right} total={total} />)

  it('praises a driver who got every phrase right', () => {
    expect(finish(3, 3)).toContain('शाबाश')
    expect(finish(3, 3)).not.toContain('href="/practice/"')
  })

  it('stays kind and offers another round when some are left', () => {
    expect(finish(1, 3)).toContain('3 में से 1')
    for (const right of [0, 1]) {
      expect(finish(right, 3)).toContain('href="/practice/"')
      expect(finish(right, 3)).not.toContain('शाबाश')
    }
  })

  it('always links to the home page', () => {
    for (const right of [0, 1, 3]) expect(finish(right, 3)).toContain('href="/"')
  })
})
