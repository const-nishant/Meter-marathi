import type { Lesson, Turn, TurnResponse } from '../../../shared/types'
import type { Spoken } from './api'
import type { Progress } from './progress'

export interface Phrase {
  lessonId: string
  turn: Turn
}

// Saved data can be old or damaged, so only lines and values we know are picked.
export function weakPhrases(progress: Progress, lessons: Lesson[]): Phrase[] {
  const lines = lessons.flatMap(({ id, turns }) => turns.map((turn) => ({ lessonId: id, turn })))
  const saved = ({ lessonId, turn }: Phrase) => progress[lessonId]?.[turn.id]

  return ['missed', 'retry'].flatMap((outcome) => lines.filter((line) => saved(line) === outcome))
}

export interface PracticeState {
  step: 'answer' | 'checking' | 'passed' | 'retry'
  phrase: number
  attempt: number
  right: number
  reply: Spoken<TurnResponse> | null
  error: string | null
}

export type PracticeAction =
  | { type: 'sent' }
  | { type: 'replied'; reply: Spoken<TurnResponse> }
  | { type: 'failed'; code: string }
  | { type: 'next' }

// The most the API takes.
const MAX_ATTEMPT = 99

export const START: PracticeState = {
  step: 'answer',
  phrase: 0,
  attempt: 1,
  right: 0,
  reply: null,
  error: null,
}

export function practiceReducer(state: PracticeState, action: PracticeAction): PracticeState {
  switch (action.type) {
    case 'sent':
      return { ...state, step: 'checking', reply: null, error: null }
    case 'replied':
      return action.reply.verdict === 'pass'
        ? { ...state, step: 'passed', reply: action.reply, right: state.right + 1 }
        : {
            ...state,
            step: 'retry',
            reply: action.reply,
            attempt: Math.min(state.attempt + 1, MAX_ATTEMPT),
          }
    case 'failed':
      return { ...state, step: 'answer', error: action.code }
    case 'next':
      return { ...START, phrase: state.phrase + 1, right: state.right }
  }
}
