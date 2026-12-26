import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '../wrangler.jsonc?raw'
import app from '../worker/index'

function post(env: object, audioBytes = 1) {
  const body = new FormData()
  body.append('audio', new File([new Uint8Array(audioBytes)], 'reply.webm'))
  for (const [name, value] of Object.entries({ lessonId: 'destination', turnId: 't1', attempt: '1' }))
    body.append(name, value)
  return app.request(
    '/api/turn',
    { method: 'POST', body, headers: { 'cf-connecting-ip': '203.0.113.7' } },
    { SARVAM_API_KEY: 'test-key', ...env },
  )
}

const limiter = (success: boolean) => ({ limit: vi.fn(async () => ({ success })) })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('limits on POST /api/turn', () => {
  it('refuses a caller over the limit before calling Sarvam', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const TURN_LIMITER = limiter(false)

    const res = await post({ TURN_LIMITER })

    expect(res.status).toBe(429)
    expect(await res.json()).toMatchObject({ error: { code: 'rate_limited' } })
    expect(TURN_LIMITER.limit).toHaveBeenCalledWith({ key: '203.0.113.7' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('lets a caller under the limit through', async () => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 500 }))

    const res = await post({ TURN_LIMITER: limiter(true) })

    expect(res.status).toBe(502)
  })

  it('is switched on in the Worker config', () => {
    expect(config).toContain('"ratelimits"')
    expect(config).toContain('"TURN_LIMITER"')
  })

  it('refuses an oversized body without reading it all as a form', async () => {
    const res = await post({}, 2 * 1024 * 1024)

    expect(res.status).toBe(413)
    expect(await res.json()).toMatchObject({ error: { code: 'too_large' } })
  })

  it('keeps the contract error shape when something unexpected breaks', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const TURN_LIMITER = {
      limit: async () => {
        throw new Error('limiter is down')
      },
    }

    const res = await post({ TURN_LIMITER })

    expect(res.status).toBe(500)
    expect(await res.json()).toMatchObject({ error: { code: 'internal' } })
  })
})
