import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import lesson from '../../../lessons/destination.json'
import type { LineResult } from '../lib/drill'
import { Summary, type NextLesson } from './Summary'

const first: LineResult = { outcome: 'first', sayThis: '' }
const retry: LineResult = { outcome: 'retry', sayThis: '' }
const missed: LineResult = { outcome: 'missed', sayThis: '' }

const summary = (results: LineResult[], nextLesson?: NextLesson) =>
  renderToStaticMarkup(
    <Summary lesson={lesson} results={results} nextLesson={nextLesson} onRestart={() => {}} />,
  )

describe('Summary', () => {
  it('counts the lines by how they went', () => {
    const html = summary([first, first, first, retry, missed])

    expect(html).toContain('<dt>पहली बार में सही</dt><dd>3</dd>')
    expect(html).toContain('<dt>दोबारा बोलकर सही</dt><dd>1</dd>')
    expect(html).toContain('<dt>और अभ्यास चाहिए</dt><dd>1</dd>')
  })

  it('gives a phrase to practise for each line that was not right', () => {
    const [, t2, t3, t4] = lesson.turns
    const html = summary([first, retry, { ...missed, sayThis: 'वीस मिनिटं.' }, missed, first])

    expect(html).toContain(t3.line)
    expect(html).toContain('वीस मिनिटं.')
    expect(html).not.toContain(t3.examples[0])
    expect(html).toContain(t4.line)
    expect(html).toContain(t4.examples[0])
    expect(html).not.toContain(t2.line)
  })

  it('has nothing to practise when every line was right', () => {
    const html = summary([first, first, retry, first, first])

    expect(html).toContain('शाबाश')
    expect(html).not.toContain('ऐसे बोलें')
  })

  it('stays kind when no line was right', () => {
    const html = summary([missed, missed, missed, missed, missed])

    expect(html).toContain('अच्छी शुरुआत')
    expect(html).not.toContain('शाबाश')
  })

  it('links to the next lesson only when there is one', () => {
    const results = lesson.turns.map(() => first)
    const html = summary(results, { label: 'किस रास्ते से जाना है', href: '/drill/route/' })

    expect(html).toContain('href="/drill/route/"')
    expect(html).toContain('किस रास्ते से जाना है')
    expect(summary(results)).not.toContain('href="/drill/')
  })

  it('links to phrase practice when a line was not right the first time', () => {
    for (const result of [retry, missed]) {
      expect(summary([first, first, first, first, result])).toContain('href="/practice/"')
    }
    expect(summary(lesson.turns.map(() => first))).not.toContain('href="/practice/"')
  })

  it('always offers another try and the home page', () => {
    const html = summary(lesson.turns.map(() => first))

    expect(html).toContain('फिर से अभ्यास करें</button>')
    expect(html).toContain('href="/"')
  })
})
