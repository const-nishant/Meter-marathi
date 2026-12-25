import { describe, expect, it } from 'vitest'
import app from '../worker/index'

describe('worker', () => {
  it('answers an unknown API path with the contract error shape', async () => {
    const res = await app.request('/api/nope')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({
      error: { code: 'not_found', message: 'Not found' },
    })
  })
})
