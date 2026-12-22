// A small stand-in for the Kie API, for the demo and the tests. It costs nothing and sends nothing:
// it speaks the same few endpoints on 127.0.0.1 and answers with the sample files in demo/samples.

import { createHash, randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { baseParams, MODELS } from '../shared/models.ts'
import { EXTRA, LIBRARY } from './library.mjs'

const SAMPLES = join(import.meta.dirname, 'samples')
const TYPE = { '.webp': 'image/webp', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' }

const files = new Map(readdirSync(SAMPLES).map((f) => [f, readFileSync(join(SAMPLES, f))]))
const digest = (b) => createHash('sha256').update(b).digest('hex')
const byDigest = new Map([...files].map(([name, data]) => [digest(data), name]))

const list = (...values) => ({ type: 'string', enum: values })
const RATIOS = list('auto', '1:1', '4:5', '3:4', '2:3', '9:16', '4:3', '3:2', '16:9')

/** Plausible controls per model, in the OpenAPI shape Kie uses. */
function properties(kieModel) {
  const m = MODELS.find((x) => x.textModel === kieModel || x.refModel === kieModel)
  const d = baseParams(m, false)
  const p = {}
  if ('aspect_ratio' in d) p.aspect_ratio = m.kind === 'video' ? list('16:9', '9:16', '1:1') : RATIOS
  if ('image_size' in d) p.image_size = list('1:1', '3:4', '4:3', '9:16', '16:9')
  if ('resolution' in d) p.resolution = m.kind === 'image' ? list('1K', '2K', '4K') : m.id === 'veo-3-1' ? list('720p', '1080p', '4k') : m.id === 'wan-3' ? list('480P', '720P', '1080P') : m.id === 'grok-video' ? list('480p', '720p', '1080p') : list('480p', '720p')
  if ('quality' in d) p.quality = m.id.startsWith('seedream') ? list('basic', 'high') : list('low', 'medium', 'high')
  if (m.id === 'veo-3-1') p.model = list('veo3_lite', 'veo3_fast', 'veo3')
  if (m.maker === 'Suno') p.model = list('V5', 'V5_5', 'V6')
  if ('duration' in d) p.duration = { type: 'integer', minimum: 4, maximum: m.id === 'veo-3-1' ? 8 : 15 }
  if ('generate_audio' in d) p.generate_audio = { type: 'boolean' }
  if ('audio' in d) p.audio = { type: 'boolean' }
  if ('instrumental' in d) p.instrumental = { type: 'boolean' }
  if ('sound_loop' in d) p.sound_loop = { type: 'boolean' }
  if ('upscale_factor' in d) p.upscale_factor = list('2', '4')
  if ('output_format' in d) p.output_format = list('png', 'jpg')
  if ('voice' in d) {
    p.voice = { ...list('EkK5I93UQWFDigLMpZcX', 'demo-voice-2', 'demo-voice-3'), description: 'EkK5I93UQWFDigLMpZcX - James, calm and deep\ndemo-voice-2 - Ada, bright\ndemo-voice-3 - Noor, warm' }
    p.speed = { type: 'number', minimum: 0.7, maximum: 1.2, description: 'step: 0.05' }
    p.stability = { type: 'number', minimum: 0, maximum: 1, description: 'step: 0.05' }
  }
  if (['flux-3-klein', 'wan-3'].includes(m.id)) p.seed = { type: 'integer' }
  if (m.id === 'qwen3') p.negative_prompt = { type: 'string' }
  return p
}

const ratioOf = (params) => {
  const [w, h] = String(params.aspect_ratio ?? params.image_size ?? '').split(':').map(Number)
  return w && h ? w / h : 0
}

let turn = 0
/** Picks the sample that fits a request best. */
function pick(model, input, references) {
  const prompt = String(input.prompt ?? input.text ?? '')
  const known = LIBRARY.find((s) => s.modelId === model.id && prompt.startsWith(s.prompt))
  if (known) return known.file
  // A moving version of one of our own pictures.
  const twin = model.kind === 'video' && references.map((r) => r.replace(/\.webp$/, '.mp4')).find((f) => files.has(f))
  if (twin) return twin
  if (model.noPrompt && references[0]) return references[0]
  const pool = EXTRA.filter((s) => s.kind === model.kind)
  const byWord = pool.filter((s) => s.words.test(prompt))
  if (byWord.length) return byWord[0].file
  const want = ratioOf(input)
  const gap = (s) => (want ? Math.abs(Math.log(s.ratio / want)) : 0)
  const best = Math.min(...pool.map(gap))
  const near = pool.filter((s) => gap(s) - best < 0.05)
  return near[turn++ % near.length].file
}

/** Starts the server on a free port of 127.0.0.1. `speed` shortens the waiting time (tests). */
export async function startFakeKie({ speed = 1 } = {}) {
  const tasks = new Map()
  const uploads = new Map()
  let balance = 4820
  let base = ''

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    const json = (data, code = 200, msg = 'success') => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ code, msg, data }))
    const chunks = []
    for await (const c of req) chunks.push(c)
    const body = Buffer.concat(chunks)

    if (url.pathname.startsWith('/samples/')) {
      const name = url.pathname.slice(9)
      const data = files.get(name)
      return data ? res.writeHead(200, { 'content-type': TYPE[extname(name)], 'content-length': data.length }).end(data) : res.writeHead(404).end()
    }
    if (req.headers.authorization !== 'Bearer demo') return json(null, 401, 'Unauthorized')
    if (url.pathname === '/api/v1/chat/credit') return json(Math.round(balance * 100) / 100)

    const schema = url.pathname.match(/^\/api\/v1\/models\/(.+)\/schema$/)
    if (schema) {
      const openapi = { paths: { '/x': { post: { requestBody: { content: { 'application/json': { schema: { properties: { input: { properties: properties(decodeURIComponent(schema[1])) } } } } } } } } } }
      return json({ openapi })
    }
    if (url.pathname === '/api/file-stream-upload') {
      const form = await new Response(body, { headers: { 'content-type': req.headers['content-type'] } }).formData()
      const id = randomUUID()
      uploads.set(id, byDigest.get(digest(Buffer.from(await form.get('file').arrayBuffer()))) ?? '')
      return json({ downloadUrl: `${base}/uploads/${id}` })
    }
    if (url.pathname === '/api/v1/jobs/createTask') {
      const { model: kieModel, input } = JSON.parse(body)
      const model = MODELS.find((m) => m.textModel === kieModel || m.refModel === kieModel)
      if (!model) return json(null, 422, 'Unknown model')
      if (/\bfail\b/i.test(String(input.prompt ?? ''))) return json(null, 422, 'The demo refuses prompts with the word "fail".')
      const references = [input[model.refField]].flat().filter(Boolean).map((u) => uploads.get(String(u).split('/').pop()) ?? '')
      const cost = model.price(input, String(input.prompt ?? input.text ?? '').length)
      const known = LIBRARY.some((s) => String(input.prompt ?? input.text ?? '').startsWith(s.prompt))
      const taskId = `demo_${randomUUID().replaceAll('-', '')}`
      tasks.set(taskId, { kieModel, input, cost, file: pick(model, input, references), start: Date.now(), wait: (known ? 0 : model.kind === 'image' ? 5000 : 7000) / speed })
      balance -= cost
      return json({ taskId })
    }
    if (url.pathname === '/api/v1/jobs/recordInfo') {
      const taskId = url.searchParams.get('taskId')
      const t = tasks.get(taskId)
      if (!t) return json({ taskId, state: 'fail', failMsg: 'The demo was restarted while this was running.', creditsConsumed: 0 })
      const done = Date.now() - t.start >= t.wait
      return json({
        taskId,
        model: t.kieModel,
        param: JSON.stringify({ model: t.kieModel, input: t.input }),
        createTime: t.start,
        state: done ? 'success' : Date.now() - t.start < 800 ? 'waiting' : 'generating',
        ...(done && { resultJson: JSON.stringify({ resultUrls: [`${base}/samples/${t.file}`] }), creditsConsumed: t.cost }),
      })
    }
    json(null, 404, 'Not found')
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${server.address().port}`
  return { base, close: () => server.close() }
}

/** Fills an empty library through the app's own API, the same way the app does it. */
export async function seed(app) {
  const call = async (path, init) => {
    const res = await fetch(app + path, init && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(init) })
    if (!res.ok) throw new Error(`${path}: ${(await res.json()).error}`)
    return res.json()
  }
  if ((await call('/api/generations?limit=1')).items.length) return
  const ids = {}
  for (const { id, reference, modelId, prompt, style, params } of LIBRARY) {
    const refIds = []
    if (reference) refIds.push((await call(`/api/generations/${ids[reference]}/reference`, {})).id)
    const [g] = await call('/api/generations', { modelId, prompt, style, params, refIds })
    if (id) {
      ids[id] = g.id
      while ((await call(`/api/generations/${g.id}`)).status !== 'done') await new Promise((r) => setTimeout(r, 400))
    }
  }
  while ((await Promise.all((await call('/api/generations?limit=100')).items.filter((g) => !['done', 'failed'].includes(g.status)).map((g) => call(`/api/generations/${g.id}`)))).length) await new Promise((r) => setTimeout(r, 500))
}
