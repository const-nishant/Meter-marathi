// A network usually gives one customer a whole IPv6 /64, so those count as one caller.
function network(ip: string) {
  if (!ip.includes(':')) return ip
  const [head, tail = ''] = ip.split('::')
  const start = head ? head.split(':') : []
  const end = tail ? tail.split(':') : []
  const groups = [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end]
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(':')
}

// Stands for an address without holding it. It cannot be turned back without the secret.
export async function callerKey(ip: string, day: string, secret: string): Promise<string> {
  const text = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    text.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const hash = await crypto.subtle.sign('HMAC', key, text.encode(`${day} ${network(ip)}`))
  return [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// A hard stop for the day, so that nobody can use up the Sarvam credits, and a share for
// each caller, so that one cannot use up everyone's. If the count cannot be kept, the call
// goes through.
export async function underDailyCap(
  db: D1Database | undefined,
  route: string,
  limit: { total: number; each: number },
  caller: string,
): Promise<boolean> {
  if (!db) return true
  const add = async (who: string) => {
    const row = await db
      .prepare(
        `INSERT INTO usage (day, route, caller, count) VALUES (date('now'), ?, ?, 1)
         ON CONFLICT (day, route, caller) DO UPDATE SET count = count + 1 RETURNING count`,
      )
      .bind(route, who)
      .first<{ count: number }>()
    return row?.count ?? 0
  }

  try {
    // The caller first: one who is over its share must not add to the total.
    if ((await add(caller)) > limit.each) return false
    const total = await add('')
    if (total === 1) await db.prepare("DELETE FROM usage WHERE day < date('now')").run()
    return total <= limit.total
  } catch {
    console.error('usage count failed')
    return true
  }
}
