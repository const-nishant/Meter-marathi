const KEY = 'favourites'

// Phrases are named "lesson/turn". The list stays on the phone.
export function readFavourites(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) && saved.every((id) => typeof id === 'string') ? saved : []
  } catch {
    return []
  }
}

export function toggleFavourite(id: string) {
  const saved = readFavourites()
  const next = saved.includes(id) ? saved.filter((other) => other !== id) : [...saved, id]
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {}
  return next
}
