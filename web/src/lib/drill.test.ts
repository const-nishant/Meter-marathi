import { describe, expect, it } from 'vitest'
import type { TurnResponse } from '../../../shared/types'
import { START, drillReducer, type DrillAction } from './drill'

const reply = (verdict: TurnResponse['verdict'], sayThis = ''): TurnResponse => ({
  transcript: 'हो',
  verdict,
  feedbackHi: '',
  sayThis,
  feedbackAudio: null,
})
const replied = (verdict: TurnResponse['verdict'], sayThis?: string): DrillAction => ({
  type: 'replied',
  reply: reply(verdict, sayThis),
})
const next: DrillAction = { type: 'next', turnCount: 2 }
const run = (...actions: DrillAction[]) => actions.reduce(drillReducer, START)

describe('drillReducer', () => {
  it('waits while a reply is checked, then shows the result', () => {
    expect(run({ type: 'sent' }).step).toBe('checking')
    expect(run({ type: 'sent' }, replied('pass'))).toMatchObject({
      step: 'passed',
      turn: 0,
      reply: reply('pass'),
    })
  })

  it('counts the next attempt after a retry', () => {
    expect(run({ type: 'sent' }, replied('retry'))).toMatchObject({ step: 'retry', attempt: 2 })
  })

  it('ends the line when the one retry is missed too', () => {
    const missed = run({ type: 'sent' }, replied('retry'), { type: 'sent' }, replied('retry'))

    expect(missed).toMatchObject({ step: 'missed', turn: 0, reply: reply('retry') })
    expect(drillReducer(missed, next)).toEqual({
      ...START,
      turn: 1,
      results: [{ outcome: 'missed', sayThis: '' }],
    })
  })

  it('remembers which attempt was judged, not the one that comes next', () => {
    const sent: DrillAction = { type: 'sent' }

    expect(run(sent, replied('pass')).judgedAttempt).toBe(1)
    expect(run(sent, replied('retry'))).toMatchObject({ judgedAttempt: 1, attempt: 2 })
    expect(run(sent, replied('retry'), sent, replied('retry')).judgedAttempt).toBe(2)
    expect(run(sent, replied('retry'), sent, replied('pass')).judgedAttempt).toBe(2)
  })

  it('can still pass on the retry', () => {
    const passed = run({ type: 'sent' }, replied('retry'), { type: 'sent' }, replied('pass'))

    expect(passed.step).toBe('passed')
  })

  it('keeps the retry when a request fails', () => {
    const failed = run(
      { type: 'sent' },
      replied('retry'),
      { type: 'sent' },
      { type: 'failed', code: 'network' },
    )

    expect(failed).toMatchObject({ step: 'answer', attempt: 2 })
  })

  it('clears the old result when a new reply is sent', () => {
    expect(run({ type: 'sent' }, replied('retry'), { type: 'sent' }).reply).toBeNull()
  })

  it('does not count a failed request as an attempt', () => {
    const failed = run({ type: 'sent' }, { type: 'failed', code: 'network' })

    expect(failed).toMatchObject({ step: 'answer', attempt: 1, error: 'network' })
    expect(drillReducer(failed, { type: 'sent' }).error).toBeNull()
  })

  it('moves to the next line with a fresh attempt count', () => {
    expect(run({ type: 'sent' }, replied('retry'), next)).toEqual({
      ...START,
      turn: 1,
      results: [{ outcome: 'missed', sayThis: '' }],
    })
  })

  it('remembers how each line went', () => {
    const on: DrillAction = { type: 'next', turnCount: 4 }
    const sent: DrillAction = { type: 'sent' }
    const done = run(
      ...[sent, replied('pass'), on],
      ...[sent, replied('retry', 'हो, बसा.'), sent, replied('pass'), on],
      ...[sent, replied('retry'), sent, replied('retry', 'मीटरप्रमाणे होईल.'), on],
      ...[sent, { type: 'failed', code: 'network' } as const, on],
    )

    expect(done.step).toBe('done')
    expect(done.results).toEqual([
      { outcome: 'first', sayThis: '' },
      { outcome: 'retry', sayThis: '' },
      { outcome: 'missed', sayThis: 'मीटरप्रमाणे होईल.' },
      { outcome: 'missed', sayThis: '' },
    ])
  })

  it('finishes after the last line and can start again', () => {
    expect(run(next, next).step).toBe('done')
    expect(run(next, next, { type: 'restart' })).toEqual(START)
  })
})
