const KEY = 'level'

// A beginner reads and hears the passenger. A confident driver only hears.
export type Level = 'beginner' | 'confident'

export function readLevel(): Level {
  try {
    return localStorage.getItem(KEY) === 'confident' ? 'confident' : 'beginner'
  } catch {
    return 'beginner'
  }
}

// If it cannot be saved, the choice lasts until the page is closed.
export function saveLevel(level: Level) {
  try {
    localStorage.setItem(KEY, level)
  } catch {}
}
