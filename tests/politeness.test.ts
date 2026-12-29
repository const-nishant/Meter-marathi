import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Lesson } from '../shared/types'
import cases from '../scripts/judge-cases.json'
import { judge } from '../worker/judge'
import { politeTip } from '../worker/politeness'

const lessons = import.meta.glob<Lesson>('../lessons/*.json', { eager: true, import: 'default' })

describe('politeness tip', () => {
  it.each([
    ['हो, बस.', 'बस', 'बसा'],
    ['थांब, येतो.', 'थांब', 'थांबा'],
    ['चल, निघूया.', 'चल', 'चला'],
    ['तुला कुठे जायचं आहे?', 'तुला', 'तुम्हाला'],
    ['पैसे दे.', 'दे', 'द्या'],
  ])('offers the respectful word for %s', (reply, said, polite) => {
    expect(politeTip(reply)).toBe(`सवारी से आदर से बोलें: «${said}» की जगह «${polite}» कहें।`)
  })

  it.each(['नाही.', 'नाही नाही!', 'नको.'])('softens a bare no: %s', (reply) => {
    expect(politeTip(reply)).toBe('मना करते समय «माफ करा» भी कहें, तो अच्छा लगेगा।')
  })

  it.each([
    'हो, बसा.',
    'माफ करा, नाही.',
    'नाही, मी जेवायला चाललोय.',
    'बस स्टँड समोर आहे.',
    'थांबा, मी बघतो.',
    'पन्नास रुपये, बस.',
    'ये घ्या.',
    'पुढे चढ आहे.',
  ])('has nothing to add to %s', (reply) => {
    expect(politeTip(reply)).toBeNull()
  })

  it('finds nothing blunt in any reply the lessons teach', () => {
    const examples = Object.values(lessons).flatMap((l) => l.turns.flatMap((t) => t.examples))

    expect(examples.length).toBeGreaterThan(0)
    expect(examples.filter((example) => politeTip(example) !== null)).toEqual([])
  })
})

describe('politeness tip on the judge test set', () => {
  it('finds nothing blunt in the replies labelled as good', () => {
    const good = cases.filter((c) => c.expected === 'pass').map((c) => c.reply)

    expect(good.filter((reply) => politeTip(reply) !== null)).toEqual([])
  })
})

describe('judge with the politeness tip', () => {
  const turn = { line: 'रिक्षा रिकामी आहे का?', examples: ['हो, बसा.'] }
  const run = (verdict: 'pass' | 'retry') => {
    const content = JSON.stringify({ verdict, feedbackHi: 'ठीक जवाब।' })
    vi.stubGlobal('fetch', async () => Response.json({ choices: [{ message: { content } }] }))
    return judge(turn, 'हो, बस.', 'test-key')
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('adds the tip to a passed reply', async () => {
    expect((await run('pass')).feedbackHi).toBe(
      'ठीक जवाब। सवारी से आदर से बोलें: «बस» की जगह «बसा» कहें।',
    )
  })

  it('leaves a retry about what to fix', async () => {
    expect((await run('retry')).feedbackHi).toBe('ठीक जवाब।')
  })
})
