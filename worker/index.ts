// Prismatelier Worker: JSON API under /api, your files under /files, the app for everything else.

import { Hono, type Context } from 'hono'
import { MODELS } from '../shared/models'
import { guard, login, logout, sameOrigin, session } from './auth'
import { HttpError, type Env } from './env'
import { credits, KieError, schemaFor } from './kie'
import { mediaMime } from './media'
import {
  deleteGeneration,
  deleteUpload,
  downloadName,
  importTask,
  listGenerations,
  listUploads,
  refreshGeneration,
  refreshOpen,
  saveGenerationThumb,
  saveUpload,
  startGeneration,
  stats,
  uploadFromOutput,
  uploadsById,
} from './store'

const MAX_UPLOAD = 25 * 1024 * 1024
const KIE_MODELS = new Set(MODELS.flatMap((m) => [m.textModel, m.refModel]).filter(Boolean))

type C = Context<{ Bindings: Env }>
const app = new Hono<{ Bindings: Env }>()

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status)
  if (err instanceof KieError) return c.json({ error: err.code === 401 ? 'Kie does not accept the API key.' : err.message }, err.code === 429 ? 429 : 502)
  console.error(err)
  return c.json({ error: 'Something went wrong on the server. Its log has the details.' }, 500)
})

async function body(c: C): Promise<Record<string, unknown>> {
  const b: unknown = await c.req.json().catch(() => null)
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new HttpError('Invalid request.', 400)
  return b as Record<string, unknown>
}

app.use('*', async (c, next) => {
  await next()
  c.header('x-content-type-options', 'nosniff')
  c.header('cross-origin-resource-policy', 'same-origin')
})
app.use('/api/*', sameOrigin, guard)
app.use('/files/*', guard)

app.get('/api/session', async (c) => c.json(await session(c)))
app.post('/api/login', login)
app.post('/api/logout', logout)

app.get('/api/credits', async (c) => {
  // The library also works while Kie is away or the key is missing.
  const [balance, s] = await Promise.all([credits(c.env).catch(() => null), stats(c.env)])
  return c.json({ balance, ...s })
})

app.get('/api/schema/:model{.+}', async (c) => {
  const model = c.req.param('model')
  if (!KIE_MODELS.has(model)) throw new HttpError('Unknown model.', 404)
  return c.json(await schemaFor(c.env, model))
})

// ---------- Generations ----------

app.get('/api/generations', async (c) => {
  const { cursor, kind, q, limit } = c.req.query()
  return c.json(await listGenerations(c.env, { cursor, kind, q, limit: Number(limit) }))
})

app.post('/api/generations', async (c) => {
  const b = await body(c)
  const count = Math.min(Math.max(Math.round(Number(b.count)) || 1, 1), 4)
  const out = []
  for (let i = 0; i < count; i++) out.push(await startGeneration(c.env, b))
  return c.json(out)
})

app.post('/api/import', async (c) => c.json(await importTask(c.env, (await body(c)).taskId)))

app.get('/api/generations/:id', async (c) => {
  const g = await refreshGeneration(c.env, c.req.param('id'))
  if (!g) throw new HttpError('This result does not exist.', 404)
  return c.json(g)
})

app.delete('/api/generations/:id', async (c) => {
  await deleteGeneration(c.env, c.req.param('id'))
  return c.json({ ok: true })
})

app.post('/api/generations/:id/reference', async (c) => c.json(await uploadFromOutput(c.env, c.req.param('id'), Number(c.req.query('index')) || 0)))

app.put('/api/generations/:id/thumb', async (c) => {
  await saveGenerationThumb(c.env, c.req.param('id'), new Blob([await c.req.arrayBuffer()], { type: c.req.header('content-type') ?? '' }))
  return c.json({ ok: true })
})

// ---------- References ----------

app.get('/api/uploads', async (c) => {
  const ids = c.req.query('ids')
  return c.json(ids ? await uploadsById(c.env, ids.split(',')) : await listUploads(c.env))
})

app.post('/api/uploads', async (c) => {
  if (Number(c.req.header('content-length')) > MAX_UPLOAD + 1024 * 1024) throw new HttpError('Files can be 25 MB at most.', 413)
  const form = await c.req.formData().catch(() => null)
  const file = form?.get('file') as File | string | null | undefined
  if (!file || typeof file === 'string') throw new HttpError('No file received.', 400)
  if (file.size > MAX_UPLOAD) throw new HttpError('Files can be 25 MB at most.', 413)
  const mime = mediaMime(file.type, file.name)
  if (!mime?.startsWith('image/')) throw new HttpError(`${file.name} is not a picture this app can use.`, 400)
  const thumb = form?.get('thumb') as File | string | null | undefined
  return c.json(await saveUpload(c.env, file, mime, thumb && typeof thumb !== 'string' ? thumb : null))
})

app.delete('/api/uploads/:id', async (c) => {
  await deleteUpload(c.env, c.req.param('id'))
  return c.json({ ok: true })
})

app.all('/api/*', () => {
  throw new HttpError('Unknown address.', 404)
})

// ---------- Files ----------

/** A single "bytes=" range; null when it cannot be served, undefined when there is none. */
function parseRange(header: string | undefined, size: number): { offset: number; length: number } | null | undefined {
  const m = header?.trim().match(/^bytes=(\d*)-(\d*)$/)
  if (!m) return undefined
  const [, a, b] = m
  if (!a) {
    const length = Math.min(Number(b), size)
    return length > 0 ? { offset: size - length, length } : null
  }
  const start = Number(a)
  const end = b ? Math.min(Number(b), size - 1) : size - 1
  return start < size && end >= start ? { offset: start, length: end - start + 1 } : null
}

app.get('/files/:folder/*', async (c) => {
  const key = new URL(c.req.url).pathname.replace(/^\/files\//, '')
  const head = await c.env.FILES.head(key)
  if (!head) throw new HttpError('This file does not exist.', 404)
  const headers = new Headers({
    'content-type': head.httpMetadata?.contentType ?? 'application/octet-stream',
    etag: head.httpEtag,
    'accept-ranges': 'bytes',
    'cache-control': 'private, max-age=31536000, immutable',
    // Stored files are shown, never run.
    'content-security-policy': "default-src 'none'; sandbox",
  })
  if (c.req.query('download') !== undefined) headers.set('content-disposition', `attachment; filename="${(await downloadName(c.env, key)).replace(/[^\w .+-]/g, '_')}"`)
  const range = parseRange(c.req.header('range'), head.size)
  if (range === null) {
    headers.set('content-range', `bytes */${head.size}`)
    return new Response(null, { status: 416, headers })
  }
  const obj = await c.env.FILES.get(key, range ? { range } : undefined)
  if (!obj) throw new HttpError('This file does not exist.', 404)
  headers.set('content-length', String(range?.length ?? head.size))
  if (range) headers.set('content-range', `bytes ${range.offset}-${range.offset + range.length - 1}/${head.size}`)
  return new Response(obj.body, { status: range ? 206 : 200, headers })
})

export default {
  fetch: app.fetch,
  // On Cloudflare, every five minutes: finish generations whose tab was closed.
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(refreshOpen(env))
  },
} satisfies ExportedHandler<Env>
