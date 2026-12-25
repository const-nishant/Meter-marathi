import { Hono } from 'hono'
import type { ApiError } from '../shared/types'

const app = new Hono()

app.notFound((c) =>
  c.json<ApiError>({ error: { code: 'not_found', message: 'Not found' } }, 404),
)

export default app
