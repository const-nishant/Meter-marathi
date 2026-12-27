import { describe, expect, it } from 'vitest'
import cng from '../../../lessons/cng.json'
import destination from '../../../lessons/destination.json'
import type { TurnResponse } from '../../../shared/types'
import { START, practiceReducer, weakPhrases, type PracticeAction } from './practice'
import type { Progress } from './progress'

const weak = (progress: unknown) =>
  weakPhrases(progress as Progress, [destination, cng]).map(
    ({ lessonId, turn }) => `${lessonId}/${turn.id}`,
  )

describe('weakPhrases', () => {
  it('collects lines from every lesson, missed ones first', () => {
    const progress = {
      cng: { t1: 'retry', t2: 'missed' },
      destination: { t1: 'first', t2: 'retry', t3: 'missed' },
    }

    expect(weak(progress)).toEqual(['destination/t3', 'cng/t2', 'destination/t2', 'cng/t1'])
  })

  it('is empty for a new driver, and when every line was right', () => {
    expect(weak({})).toEqual([])
    expect(weak({ cng: { t1: 'first', t2: 'first' } })).toEqual([])
  })

  it('ignores lessons, lines and values it does not know', () => {
    const progress = {
      gone: { t1: 'missed' },
      cng: { t1: 'missed', t99: 'missed', t2: 'MISSED', t3: 1, t4: { outcome: 'missed' } },
    }

    expect(weak(progress)).toEqual(['cng/t1'])
  })

  it.each([null, 'missed', 7, ['missed'], true])('ignores a lesson saved as %j', (lines) => {
    expect(weak({ destination: lines, cng: { t1: 'retry' } })).toEqual(['cng/t1'])
  })
})

const reply = (verdict: TurnResponse['verdict']): TurnResponse => ({
  transcript: 'हो',
  verdict,
  feedbackHi: '',
  sayThis: '',
  feedbackAudio: null,
})
const sent: PracticeAction = { type: 'sent' }
const pass: PracticeAction = { type: 'replied', reply: reply('pass') }
const retry: PracticeAction = { type: 'replied', reply: reply('retry') }
const next: PracticeAction = { type: 'next' }
const run = (...actions: PracticeAction[]) => actions.reduce(practiceReducer, START)

describe('practiceReducer', () => {
  it('waits while a reply is checked, without the old result', () => {
    expect(run(sent, retry, sent)).toMatchObject({ step: 'checking', reply: null, error: null })
  })

  it('lets the driver try as often as needed, counting each attempt', () => {
    expect(run(sent, retry, sent, retry, sent, retry)).toMatchObject({ step: 'retry', attempt: 4 })
  })

  it('never counts past 99, the most the API takes', () => {
    const tries = Array.from({ length: 120 }, () => [sent, retry]).flat()

    expect(run(...tries).attempt).toBe(99)
  })

  it('does not count a failed request as an attempt', () => {
    const failed = run(sent, retry, sent, { type: 'failed', code: 'network' })

    expect(failed).toMatchObject({ step: 'answer', attempt: 2, error: 'network' })
  })

  it('moves on with a fresh count and keeps how many were right', () => {
    expect(run(sent, retry, sent, pass, next)).toEqual({ ...START, phrase: 1, right: 1 })
  })

  it('does not count a skipped phrase as right', () => {
    expect(run(next, sent, retry, next)).toEqual({ ...START, phrase: 2 })
  })
})
