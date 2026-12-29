const JOB_URL = 'https://api.sarvam.ai/doc-ai/v1/job'
const TIMEOUT_MS = 15_000
const POLL_MS = 500
const FAILED = new Set(['failed', 'rejected'])
const FINISHED = new Set(['completed', 'partially_completed'])

interface Results {
  documents: { pages: { blocks: { text: string; reading_order: number }[] }[] }[]
}

// Sarvam Vision runs as a job: send the photo, wait, fetch the text. Null if that fails.
export async function readText(
  photo: File,
  apiKey: string,
  { timeoutMs = TIMEOUT_MS, pollMs = POLL_MS } = {},
): Promise<string | null> {
  const headers = { 'api-subscription-key': apiKey }
  const signal = AbortSignal.timeout(timeoutMs)
  const body = new FormData()
  body.append('file', photo, photo.type === 'image/png' ? 'board.png' : 'board.jpg')
  body.append('language', 'mr-IN')
  body.append('output_format', 'md')

  const call = async <T>(path: string, init?: RequestInit): Promise<T> => {
    const res = await fetch(`${JOB_URL}/${path}`, { ...init, headers, signal })
    if (!res.ok) throw new Error(`Vision ${res.status}`)
    return (await res.json()) as T
  }

  try {
    const job = await call<{ job_id: string }>('parse', { method: 'POST', body })
    for (;;) {
      const { status } = await call<{ status: string }>(`${job.job_id}/status`)
      if (FINISHED.has(status)) break
      if (FAILED.has(status) || signal.aborted) return null
      await new Promise((resolve) => setTimeout(resolve, pollMs))
    }
    const { documents } = await call<Results>(`${job.job_id}/results`)
    return documents
      .flatMap((document) => document.pages)
      .flatMap((page) => [...page.blocks].sort((a, b) => a.reading_order - b.reading_order))
      .map((block) => block.text)
      .join('\n')
  } catch (error) {
    console.error('reading failed', error instanceof Error ? error.name : 'unknown')
    return null
  }
}
