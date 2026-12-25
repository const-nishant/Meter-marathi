import type { TurnResponse } from '../../../shared/types'

export interface DrillState {
  step: 'answer' | 'checking' | 'passed' | 'retry' | 'done'
  turn: number
  attempt: number
  reply: TurnResponse | null
  error: string | null
}

export type DrillAction =
  | { type: 'sent' }
  | { type: 'replied'; reply: TurnResponse }
  | { type: 'failed'; code: string }
  | { type: 'next'; turnCount: number }
  | { type: 'restart' }

export const START: DrillState = { step: 'answer', turn: 0, attempt: 1, reply: null, error: null }

export function drillReducer(state: DrillState, action: DrillAction): DrillState {
  switch (action.type) {
    case 'sent':
      return { ...state, step: 'checking', reply: null, error: null }
    case 'replied':
      return action.reply.verdict === 'pass'
        ? { ...state, step: 'passed', reply: action.reply }
        : { ...state, step: 'retry', reply: action.reply, attempt: state.attempt + 1 }
    case 'failed':
      return { ...state, step: 'answer', error: action.code }
    case 'next':
      return state.turn + 1 < action.turnCount
        ? { ...START, turn: state.turn + 1 }
        : { ...state, step: 'done' }
    case 'restart':
      return START
  }
}
