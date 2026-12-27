const KEY = 'deviceId'

// The Worker logs an attempt only when the id has this shape.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// No id means the attempt is not logged; the drill works the same.
export function getDeviceId(): string | null {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved && UUID.test(saved)) return saved

    const id = crypto.randomUUID()
    localStorage.setItem(KEY, id)
    return id
  } catch {
    return null
  }
}
