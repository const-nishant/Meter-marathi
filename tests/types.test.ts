import { describe, expectTypeOf, it } from 'vitest'
import type { ApiError, Lesson, TurnResponse } from '../shared/types'

describe('board contract', () => {
  it('types the turn response', () => {
    expectTypeOf<TurnResponse>().toEqualTypeOf<{
      transcript: string
      verdict: 'pass' | 'retry'
      feedbackHi: string
      sayThis: string
      feedbackAudio: string | null
    }>()
  })

  it('types the error body', () => {
    expectTypeOf<ApiError>().toEqualTypeOf<{
      error: { code: string; message: string }
    }>()
  })

  it('types a lesson', () => {
    expectTypeOf<Lesson>().toEqualTypeOf<{
      id: string
      title: string
      turns: {
        id: string
        line: string
        audio: string
        examples: string[]
        hintHi: string
        meaning?: string
        replyMeaning?: string
      }[]
    }>()
  })
})
