const KEY = 'mood'

export interface Mood {
  id: string
  text: string
  speed: number
}

export const moods: Mood[] = [
  { id: 'calm', text: 'सवारी आराम से कहती है', speed: 1 },
  { id: 'hurry', text: 'सवारी जल्दी में कहती है', speed: 1.25 },
  { id: 'elderly', text: 'बुज़ुर्ग सवारी धीरे-धीरे कहती है', speed: 0.85 },
]

function savedMood() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

// Saved so that the next lesson, which is a new page, also gets a different mood.
export function nextMood(last = savedMood(), random = Math.random): Mood {
  const others = moods.filter(({ id }) => id !== last)
  const mood = others[Math.floor(random() * others.length)]
  try {
    localStorage.setItem(KEY, mood.id)
  } catch {}
  return mood
}
