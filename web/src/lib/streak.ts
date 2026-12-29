import { t } from './i18n'

const KEY = 'daily'

// The last day that was done, and how many days in a row that made.
interface Saved {
  day: number
  count: number
}

export interface Streak {
  done: boolean
  days: number
}

function readSaved(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    const valid = Number.isSafeInteger(saved?.day) && Number.isSafeInteger(saved.count)
    return valid && saved.count > 0 ? saved : null
  } catch {
    return null
  }
}

// A row that ended yesterday can still go on today. Any other gap ends it.
export function readStreak(day: number): Streak {
  const saved = readSaved()
  if (saved?.day === day) return { done: true, days: saved.count }
  return { done: false, days: saved?.day === day - 1 ? saved.count : 0 }
}

// Stays on the phone. If it cannot be saved, the question works the same.
export function finishDay(day: number): Streak {
  const { done, days } = readStreak(day)
  const count = done ? days : days + 1
  try {
    localStorage.setItem(KEY, JSON.stringify({ day, count }))
  } catch {}
  return { done: true, days: count }
}

export function daysText(days: number) {
  return days === 1 ? t('1 दिन पूरा।') : t('लगातार {days} दिन पूरे।', { days })
}
