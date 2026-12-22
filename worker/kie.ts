// Thin Kie.ai client: task creation, status, uploads, credits and model schemas.

import type { Field } from '../shared/api'
import { HttpError, type Env } from './env'

const api = (env: Env) => env.KIE_API_BASE || 'https://api.kie.ai'
const uploadApi = (env: Env) => env.KIE_UPLOAD_BASE || 'https://kieai.redpandaai.co'

export class KieError extends Error {
  code: number
  constructor(message: string, code: number) {
    super(message)
    this.code = code
  }
}

export const RATE_LIMIT_TEXT = 'Kie is busy right now. Please try again in a moment.'

export const isRateLimit = (code: number | undefined, msg: string | undefined) => code === 429 || /frequen/i.test(msg ?? '')

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function call<T>(env: Env, url: string, init: RequestInit = {}): Promise<T> {
  if (!env.KIE_API_KEY) throw new HttpError('KIE_API_KEY is not set. See the README.', 503)
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${env.KIE_API_KEY}`, ...(init.headers ?? {}) },
  })
  const text = await res.text()
  let body: { code?: number; msg?: string; data?: unknown }
  try {
    body = JSON.parse(text)
  } catch {
    throw new KieError(`Kie sent an answer that cannot be read (HTTP ${res.status})`, res.status)
  }
  if (!res.ok || (body.code !== undefined && body.code !== 200)) {
    const code = body.code ?? res.status
    if (isRateLimit(code, body.msg) || res.status === 429) throw new KieError(RATE_LIMIT_TEXT, 429)
    throw new KieError(body.msg || `Kie error ${code}`, code)
  }
  return body.data as T
}

export const credits = (env: Env) => call<number>(env, `${api(env)}/api/v1/chat/credit`)

export const createTask = (env: Env, model: string, input: Record<string, unknown>) =>
  call<{ taskId: string }>(env, `${api(env)}/api/v1/jobs/createTask`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input }),
  })

export interface TaskInfo {
  taskId: string
  /** Kie model id, e.g. nano-banana-2-1. */
  model?: string
  /** The request as sent, as JSON text; its `input` may itself be JSON text. */
  param?: string | null
  createTime?: number | null
  state: 'waiting' | 'queuing' | 'generating' | 'success' | 'fail'
  resultJson?: string | null
  failCode?: string | null
  failMsg?: string | null
  costTime?: number | null
  creditsConsumed?: number | null
  progress?: number | null
  /** resultJson already parsed by Kie. */
  response?: unknown
}

export const taskInfo = (env: Env, taskId: string) =>
  call<TaskInfo>(env, `${api(env)}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`)

/** Uploads a file to Kie's temporary storage (kept 24 hours) and returns its public URL. */
export async function uploadToKie(env: Env, body: Blob, name: string): Promise<string> {
  const form = new FormData()
  form.append('file', body, name)
  form.append('uploadPath', 'prismatelier')
  form.append('fileName', `${crypto.randomUUID()}-${name.replace(/[^\w.-]+/g, '_')}`)
  const data = await call<{ downloadUrl: string }>(env, `${uploadApi(env)}/api/file-stream-upload`, { method: 'POST', body: form })
  return data.downloadUrl
}

// ---------- Schemas ----------

const LABELS: Record<string, string> = {
  aspect_ratio: 'Format',
  image_size: 'Format',
  resolution: 'Size',
  size: 'Size',
  quality: 'Quality',
  output_format: 'File type',
  num_images: 'Number of images',
  seed: 'Seed',
  background: 'Background',
  enhance_prompt: 'Rewrite prompt',
  prompt_extend: 'Rewrite prompt',
  negative_prompt: 'Leave out',
  duration: 'Seconds',
  generate_audio: 'Sound',
  enable_audio: 'Sound',
  audio: 'Sound',
  model: 'Version',
  enable_translation: 'Translate prompt',
  instrumental: 'Instrumental',
  vocal_gender: 'Vocals',
  sound_loop: 'Loop',
  sound_tempo: 'Tempo (BPM)',
  sound_key: 'Key',
  voice: 'Voice',
  speed: 'Speed',
  stability: 'Stability',
  similarity_boost: 'Similarity',
  style: 'Expression',
  language_code: 'Language',
  upscale_factor: 'Factor',
}

const SKIP = new Set(['prompt', 'text', 'nsfw_checker', 'callBackUrl'])

type Json = Record<string, unknown>

function resolve(node: unknown, root: Json): Json {
  let n = node as Json
  for (let i = 0; i < 10 && n && typeof n === 'object' && typeof n.$ref === 'string'; i++) {
    const parts = (n.$ref as string).replace(/^#\//, '').split('/')
    let x: unknown = root
    for (const p of parts) x = (x as Json)?.[p]
    n = x as Json
  }
  return n ?? {}
}

/** Reads "value - Label" lines from a description, e.g. ElevenLabs voices. */
function labelsFromDescription(desc: string, values: unknown[]): Map<string, string> {
  const map = new Map<string, string>()
  for (const line of desc.split('\n')) {
    const m = line.match(/^\s*([\w.-]+)\s+-\s+(.+?)\s*$/)
    if (m && values.includes(m[1])) map.set(m[1], m[2])
  }
  return map
}

export function simplifySchema(openapi: Json): { fields: Field[]; required: string[]; path: string } {
  const paths = (openapi.paths ?? {}) as Record<string, Record<string, Json>>
  for (const [path, ops] of Object.entries(paths)) {
    const op = ops.post
    if (!op?.requestBody) continue
    const schema = resolve(((op.requestBody as Json).content as Json)?.['application/json'] && (((op.requestBody as Json).content as Json)['application/json'] as Json).schema, openapi)
    const props = (schema.properties ?? {}) as Json
    const input = props.input ? resolve(props.input, openapi) : schema
    const required = ((input.required as string[]) ?? []).slice()
    const fields: Field[] = []
    for (const [name, raw] of Object.entries((input.properties ?? {}) as Json)) {
      if (SKIP.has(name)) continue
      const p = resolve(raw, openapi)
      const desc = String(p.description ?? '')
      const base = {
        name,
        label: LABELS[name] ?? name.replace(/_/g, ' '),
        defaultValue: p.default,
        required: required.includes(name),
      }
      if (Array.isArray(p.enum)) {
        const labels = labelsFromDescription(desc, p.enum)
        if (p.type === 'boolean') {
          fields.push({ ...base, type: 'boolean' })
          continue
        }
        fields.push({
          ...base,
          type: 'enum',
          options: (p.enum as (string | number)[]).map((v) => ({ value: v, label: labels.get(String(v)) ?? String(v) })),
        })
      } else if (p.type === 'boolean') {
        fields.push({ ...base, type: 'boolean' })
      } else if (p.type === 'number' || p.type === 'integer') {
        let min = p.minimum as number | undefined
        let max = p.maximum as number | undefined
        const range = desc.match(/(\d+)\s*[-–]\s*(\d+)\s*sec/i)
        if (min === undefined && range) {
          min = Number(range[1])
          max = Number(range[2])
        }
        const stepMatch = desc.match(/step:?\s*([\d.]+)/i)
        fields.push({
          ...base,
          type: p.type === 'integer' ? 'integer' : 'number',
          min,
          max,
          step: stepMatch ? Number(stepMatch[1]) : p.type === 'integer' ? 1 : 0.01,
        })
      } else if (p.type === 'string') {
        fields.push({ ...base, type: 'string' })
      }
    }
    return { fields, required, path }
  }
  return { fields: [], required: [], path: '' }
}

// Kie allows one schema request per second. Each request books the next free slot and waits
// for it in its own context (a shared promise chain could hang when the request that owns it ends).
let nextSlot = 0

async function waitForSlot() {
  const now = Date.now()
  const at = Math.max(now, nextSlot)
  nextSlot = at + 1100
  if (at > now) await sleep(at - now)
}

async function cachedSchema(env: Env, kieModel: string): Promise<Field[] | null> {
  const cached = await env.DB.prepare('SELECT fields, fetched_at FROM schemas WHERE kie_model = ?').bind(kieModel).first<{ fields: string; fetched_at: number }>()
  return cached && Date.now() - cached.fetched_at < 24 * 3600_000 ? JSON.parse(cached.fields) : null
}

export async function schemaFor(env: Env, kieModel: string): Promise<Field[]> {
  const cached = await cachedSchema(env, kieModel)
  if (cached) return cached
  let data: { openapi: Json | string | null } | undefined
  for (let attempt = 0; !data; attempt++) {
    await waitForSlot()
    // Another request may have fetched it while this one waited.
    const fresh = await cachedSchema(env, kieModel)
    if (fresh) return fresh
    try {
      data = await call<{ openapi: Json | string | null }>(env, `${api(env)}/api/v1/models/${kieModel}/schema`)
    } catch (e) {
      if (!(e instanceof KieError) || e.code !== 429 || attempt >= 3) throw e
      await sleep(1200)
    }
  }
  const openapi = typeof data.openapi === 'string' ? JSON.parse(data.openapi) : data.openapi
  const { fields } = openapi ? simplifySchema(openapi) : { fields: [] }
  await env.DB.prepare('INSERT OR REPLACE INTO schemas (kie_model, fetched_at, fields) VALUES (?, ?, ?)')
    .bind(kieModel, Date.now(), JSON.stringify(fields))
    .run()
  return fields
}

// ---------- Results ----------

const EXT_TYPE: Record<string, 'image' | 'video' | 'audio'> = {
  png: 'image', jpg: 'image', jpeg: 'image', webp: 'image', gif: 'image',
  mp4: 'video', mov: 'video', webm: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', aac: 'audio', flac: 'audio',
}

/** Finds the media URLs in a Kie result, skipping streaming duplicates and source files. Falls back to the parsed response. */
export function resultUrls(resultJson: string | null | undefined, response?: unknown): { url: string; hint?: 'image' | 'video' | 'audio' }[] {
  let parsed: unknown = null
  if (resultJson) {
    try {
      parsed = JSON.parse(resultJson)
    } catch {
      parsed = null
    }
  }
  if (parsed === null || parsed === undefined || (typeof parsed === 'object' && !Object.keys(parsed as object).length)) parsed = response
  if (!parsed) return []
  const found: { url: string; hint?: 'image' | 'video' | 'audio' }[] = []
  const seen = new Set<string>()
  const walk = (node: unknown, key = '') => {
    if (typeof node === 'string') {
      if (!/^https?:\/\//.test(node) || seen.has(node)) return
      const k = key.toLowerCase()
      if (k.includes('stream') || k.startsWith('source') || k.includes('origin')) return
      const ext = node.split('?')[0].split('.').pop()?.toLowerCase() ?? ''
      const hint = EXT_TYPE[ext] ?? (k.includes('audio') ? 'audio' : k.includes('video') ? 'video' : undefined)
      if (!hint && !k.includes('url') && !k.includes('result')) return
      seen.add(node)
      found.push({ url: node, hint })
      return
    }
    if (Array.isArray(node)) node.forEach((v) => walk(v, key))
    else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, k)
  }
  walk(parsed)
  return found.slice(0, 8)
}

export function typeFromMime(mime: string, hint?: 'image' | 'video' | 'audio'): 'image' | 'video' | 'audio' {
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  if (mime.startsWith('audio/')) return 'audio'
  return hint ?? 'image'
}
