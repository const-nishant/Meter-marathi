export interface TurnResponse {
  transcript: string
  verdict: 'pass' | 'retry'
  feedbackHi: string
  sayThis: string
  feedbackAudio: string | null
}

export interface ApiError {
  error: { code: string; message: string }
}

export interface Turn {
  id: string
  line: string
  audio: string
  examples: string[]
  hintHi: string
  // Added while the site is built: what the line and the first example mean.
  meaning?: string
  replyMeaning?: string
}

export interface Lesson {
  id: string
  title: string
  turns: Turn[]
}

export interface ReadResponse {
  marathi: string
  hindi: string | null
  audio: string | null
}

export interface GroupResponse {
  drivers: number
  said: number
}

export interface SayResponse {
  heard: string
  marathi: string
  audio: string | null
}
