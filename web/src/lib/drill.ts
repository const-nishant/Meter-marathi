import type { TurnResponse } from '../../../shared/types'

export interface LineResult {
  outcome: 'first' | 'retry' | 'missed'
  sayThis: string
}

export interface DrillState {
  step: 'answer' | 'checking' | 'passed' | 'retry' | 'missed' | 'done'
  turn: number
  attempt: number
  reply: TurnResponse | null
  error: string | null
  results: LineResult[]
}

export type DrillAction =
  | { type: 'sent' }
  | { type: 'replied'; reply: TurnResponse }
  | { type: 'failed'; code: string }
  | { type: 'next'; turnCount: number }
  | { type: 'restart' }

// One retry, then the passenger moves on.
const MAX_ATTEMPTS = 2

export const START: DrillState = {
  step: 'answer',
  turn: 0,
  attempt: 1,
  reply: null,
  error: null,
  results: [],
}

// A line that was skipped counts as missed.
function lineResult({ step, attempt, reply }: DrillState): LineResult {
  if (step !== 'passed') return { outcome: 'missed', sayThis: reply?.sayThis ?? '' }
  return { outcome: attempt === 1 ? 'first' : 'retry', sayThis: '' }
}

export function drillReducer(state: DrillState, action: DrillAction): DrillState {
  switch (action.type) {
    case 'sent':
      return { ...state, step: 'checking', reply: null, error: null }
    case 'replied':
      if (action.reply.verdict === 'pass') return { ...state, step: 'passed', reply: action.reply }
      return state.attempt < MAX_ATTEMPTS
        ? { ...state, step: 'retry', reply: action.reply, attempt: state.attempt + 1 }
        : { ...state, step: 'missed', reply: action.reply }
    case 'failed':
      return { ...state, step: 'answer', error: action.code }
    case 'next': {
      const results = [...state.results, lineResult(state)]
      return state.turn + 1 < action.turnCount
        ? { ...START, turn: state.turn + 1, results }
        : { ...state, step: 'done', results }
    }
    case 'restart':
      return START
  }
}
