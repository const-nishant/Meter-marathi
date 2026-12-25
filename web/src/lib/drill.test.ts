import { describe, expect, it } from 'vitest'
import type { TurnResponse } from '../../../shared/types'
import { START, drillReducer, type DrillAction } from './drill'

const reply = (verdict: TurnResponse['verdict']): TurnResponse => ({
  transcript: 'हो',
  verdict,
  feedbackHi: '',
  sayThis: '',
  feedbackAudio: null,
})
const replied = (verdict: TurnResponse['verdict']): DrillAction => ({
  type: 'replied',
  reply: reply(verdict),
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

  it('clears the old result when a new reply is sent', () => {
    expect(run({ type: 'sent' }, replied('retry'), { type: 'sent' }).reply).toBeNull()
  })

  it('does not count a failed request as an attempt', () => {
    const failed = run({ type: 'sent' }, { type: 'failed', code: 'network' })

    expect(failed).toMatchObject({ step: 'answer', attempt: 1, error: 'network' })
    expect(drillReducer(failed, { type: 'sent' }).error).toBeNull()
  })

  it('moves to the next line with a fresh attempt count', () => {
    expect(run({ type: 'sent' }, replied('retry'), next)).toEqual({ ...START, turn: 1 })
  })

  it('finishes after the last line and can start again', () => {
    expect(run(next, next).step).toBe('done')
    expect(run(next, next, { type: 'restart' })).toEqual(START)
  })
})
