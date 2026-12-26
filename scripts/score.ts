// got is null when the call failed. judge() reports that as "retry", which must not count as right.
export function summarise<T extends { expected: string; got: string | null }>(results: T[]) {
  const judged = results.filter((r) => r.got !== null)
  const misses = judged.filter((r) => r.got !== r.expected)
  return {
    right: judged.length - misses.length,
    judged: judged.length,
    errors: results.length - judged.length,
    misses,
  }
}
