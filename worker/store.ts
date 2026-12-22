// Generations and references: starts Kie tasks, follows them and copies every result into your own storage.

import type { Generation, Output, Upload } from '../shared/api'
import { baseParams, kieModelFor, MODELS, modelById, type Kind, type Params } from '../shared/models'
import { styleById } from '../shared/styles'
import { HttpError, type Env } from './env'
import { createTask, resultUrls, taskInfo, typeFromMime, uploadToKie } from './kie'
import { extFor, mediaMime } from './media'

const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16)

interface GenRow {
  id: string
  created_at: number
  updated_at: number
  model_id: string
  kie_model: string
  kind: string
  prompt: string
  style: string | null
  params: string
  ref_ids: string
  task_id: string | null
  status: string
  error: string | null
  estimate: number | null
  credits: number | null
  outputs: string
  thumb_key: string | null
  checked_at: number
  attempts: number
}

const toGeneration = (r: GenRow): Generation => ({
  id: r.id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  modelId: r.model_id,
  kind: r.kind as Kind,
  prompt: r.prompt,
  style: r.style,
  params: JSON.parse(r.params),
  refIds: JSON.parse(r.ref_ids),
  status: r.status as Generation['status'],
  error: r.error,
  estimate: r.estimate,
  credits: r.credits,
  outputs: JSON.parse(r.outputs),
  thumbUrl: r.thumb_key ? `/files/${r.thumb_key}` : null,
})

interface UploadRow {
  id: string
  created_at: number
  name: string
  mime: string
  size: number
  r2_key: string
  thumb_key: string | null
  kie_url: string | null
  kie_url_at: number | null
}

const toUpload = (r: UploadRow): Upload => ({
  id: r.id,
  createdAt: r.created_at,
  name: r.name,
  mime: r.mime,
  size: r.size,
  url: `/files/${r.r2_key}`,
  thumbUrl: r.thumb_key ? `/files/${r.thumb_key}` : null,
})

// ---------- References ----------

const isThumb = (b: Blob) => b.size > 0 && b.size <= 512 * 1024 && b.type === 'image/jpeg'

async function putThumb(env: Env, id: string, thumb: Blob) {
  const key = `thumbs/${id}.jpg`
  await env.FILES.put(key, await thumb.arrayBuffer(), { httpMetadata: { contentType: 'image/jpeg' } })
  return key
}

export async function saveUpload(env: Env, file: File, mime: string, thumb: Blob | null): Promise<Upload> {
  const id = uid()
  const key = `uploads/${id}.${extFor(mime)}`
  await env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: mime } })
  const thumbKey = thumb && isThumb(thumb) ? await putThumb(env, id, thumb) : null
  await env.DB.prepare('INSERT INTO uploads (id, created_at, name, mime, size, r2_key, thumb_key) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, Date.now(), file.name, mime, file.size, key, thumbKey)
    .run()
  return toUpload((await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first<UploadRow>())!)
}

export async function listUploads(env: Env): Promise<Upload[]> {
  const { results } = await env.DB.prepare('SELECT * FROM uploads WHERE hidden = 0 ORDER BY created_at DESC LIMIT 500').all<UploadRow>()
  return results.map(toUpload)
}

export async function uploadsById(env: Env, ids: string[]): Promise<Upload[]> {
  const found = await Promise.all(ids.slice(0, 16).map((id) => env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first<UploadRow>()))
  return found.filter((r): r is UploadRow => !!r).map(toUpload)
}

/** Deletes a reference. Its file stays when it belongs to a result. */
export async function deleteUpload(env: Env, id: string) {
  const row = await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first<UploadRow>()
  if (!row) return
  if (!row.r2_key.startsWith('outputs/')) {
    await env.FILES.delete(row.r2_key)
    if (row.thumb_key) await env.FILES.delete(row.thumb_key)
  }
  await env.DB.prepare('DELETE FROM uploads WHERE id = ?').bind(id).run()
}

/** Makes a finished result usable as a reference. */
export async function uploadFromOutput(env: Env, genId: string, index: number): Promise<Upload> {
  const row = await env.DB.prepare('SELECT * FROM generations WHERE id = ? AND deleted = 0').bind(genId).first<GenRow>()
  const out = row ? (JSON.parse(row.outputs) as Output[])[index] : undefined
  if (!row || !out) throw new HttpError('This result does not exist.', 404)
  const existing = await env.DB.prepare('SELECT * FROM uploads WHERE r2_key = ?').bind(out.key).first<UploadRow>()
  if (existing) return toUpload(existing)
  const head = await env.FILES.head(out.key)
  const id = uid()
  await env.DB.prepare('INSERT INTO uploads (id, created_at, name, mime, size, r2_key, thumb_key, hidden) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .bind(id, Date.now(), row.prompt.slice(0, 60) || 'Result', out.mime, head?.size ?? 0, out.key, index === 0 ? row.thumb_key : null)
    .run()
  return toUpload((await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(id).first<UploadRow>())!)
}

/** Address of a reference that Kie can fetch. Kie keeps uploads for 24 hours, so older copies are sent again. */
async function kieUrlFor(env: Env, uploadId: string): Promise<string> {
  const row = await env.DB.prepare('SELECT * FROM uploads WHERE id = ?').bind(uploadId).first<UploadRow>()
  if (!row) throw new HttpError('A reference no longer exists. Please remove it and try again.', 404)
  if (row.kie_url && row.kie_url_at && Date.now() - row.kie_url_at < 20 * 3600_000) return row.kie_url
  const obj = await env.FILES.get(row.r2_key)
  if (!obj) throw new HttpError('The file of a reference is missing.', 404)
  const url = await uploadToKie(env, new Blob([await obj.arrayBuffer()], { type: row.mime }), `${row.id}.${extFor(row.mime)}`)
  await env.DB.prepare('UPDATE uploads SET kie_url = ?, kie_url_at = ? WHERE id = ?').bind(url, Date.now(), row.id).run()
  return url
}

// ---------- Starting ----------

export interface NewGeneration {
  modelId?: unknown
  prompt?: unknown
  style?: unknown
  params?: unknown
  refIds?: unknown
}

/** Checks every field first, so a bad request never costs credits. */
export async function startGeneration(env: Env, req: NewGeneration): Promise<Generation> {
  const model = typeof req.modelId === 'string' ? modelById(req.modelId) : undefined
  if (!model) throw new HttpError('Unknown model.', 400)
  const refIds = Array.isArray(req.refIds) ? req.refIds.filter((r): r is string => typeof r === 'string').slice(0, model.maxRefs ?? 0) : []
  const hasRefs = refIds.length > 0
  if (!hasRefs && (model.refsRequired || !model.textModel)) throw new HttpError(`${model.name} needs a reference image.`, 400)
  const kieModel = kieModelFor(model, hasRefs)!
  const own = req.params && typeof req.params === 'object' && !Array.isArray(req.params) ? (req.params as Params) : {}
  const params: Params = { ...baseParams(model, hasRefs), ...own }
  for (const k of model.hide ?? []) delete params[k]
  const prompt = !model.noPrompt && typeof req.prompt === 'string' ? req.prompt.trim() : ''
  if (!model.noPrompt && !prompt) throw new HttpError('Please write a prompt first.', 400)
  const style = model.kind === 'image' && !model.noPrompt && typeof req.style === 'string' ? styleById(req.style) : undefined
  const sent = style ? `${prompt}\n\nStyle: ${style.sentence}` : prompt
  if (model.maxPrompt && sent.length > model.maxPrompt) throw new HttpError(`The prompt has ${sent.length} characters. ${model.name} takes ${model.maxPrompt} at most.`, 400)

  const input: Params = { ...params, ...model.fixed }
  if (sent) input[model.promptField ?? 'prompt'] = sent
  if (hasRefs && model.refField) {
    const urls = await Promise.all(refIds.map((id) => kieUrlFor(env, id)))
    input[model.refField] = model.refSingle ? urls[0] : urls
    Object.assign(input, model.refFixed)
  }

  // The row comes first: a task that costs credits is never unknown to the library.
  const id = uid()
  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO generations (id, created_at, updated_at, model_id, kie_model, kind, prompt, style, params, ref_ids, status, estimate, checked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting', ?, ?)`,
  )
    .bind(id, now, now, model.id, kieModel, model.kind, prompt, style?.id ?? null, JSON.stringify(params), JSON.stringify(refIds), model.price(params, sent.length), now)
    .run()
  try {
    const { taskId } = await createTask(env, kieModel, input)
    await env.DB.prepare('UPDATE generations SET task_id = ? WHERE id = ?').bind(taskId, id).run()
  } catch (e) {
    await fail(env, id, (e as Error).message, 0)
  }
  return (await getGeneration(env, id))!
}

// ---------- Following ----------

const MAX_SAVE_ATTEMPTS = 5
const OPEN = "('waiting','generating','saving')"

const fail = (env: Env, id: string, error: string, credits: number | null) =>
  env.DB.prepare("UPDATE generations SET status = 'failed', error = ?, credits = ?, updated_at = ? WHERE id = ?").bind(error, credits, Date.now(), id).run()

export async function getGeneration(env: Env, id: string): Promise<Generation | null> {
  const row = await env.DB.prepare('SELECT * FROM generations WHERE id = ? AND deleted = 0').bind(id).first<GenRow>()
  return row ? toGeneration(row) : null
}

/** Asks Kie how an open generation is doing and stores finished results. Safe to call from several tabs at once. */
export async function refreshGeneration(env: Env, id: string): Promise<Generation | null> {
  const row = await env.DB.prepare('SELECT * FROM generations WHERE id = ? AND deleted = 0').bind(id).first<GenRow>()
  if (!row) return null
  const now = Date.now()
  if (row.status === 'done' || row.status === 'failed') return toGeneration(row)
  if (!row.task_id) {
    if (now - row.created_at > 120_000) await fail(env, id, 'The request never reached Kie.', 0)
    return getGeneration(env, id)
  }
  // At most one question to Kie every 2 seconds; a row being saved waits 90 seconds for its next attempt.
  if (now - row.checked_at < (row.status === 'saving' ? 90_000 : 2000)) return toGeneration(row)
  const claim = await env.DB.prepare('UPDATE generations SET checked_at = ? WHERE id = ? AND checked_at = ?').bind(now, id, row.checked_at).run()
  if (claim.meta.changes !== 1) return toGeneration(row)

  let info
  try {
    info = await taskInfo(env, row.task_id)
  } catch (e) {
    // Kie or the network has a hiccup: keep waiting. The result stays at Kie for 14 days.
    if (now - row.created_at > 24 * 3600_000) await fail(env, id, (e as Error).message, null)
    return getGeneration(env, id)
  }
  if (info.state === 'fail') {
    await fail(env, id, info.failMsg || `Kie error ${info.failCode ?? ''}`.trim(), info.creditsConsumed ?? 0)
    return getGeneration(env, id)
  }
  if (info.state !== 'success') {
    if (now - row.created_at > 2 * 3600_000) await fail(env, id, 'Kie did not deliver a result within two hours.', null)
    else await env.DB.prepare('UPDATE generations SET status = ? WHERE id = ?').bind(info.state === 'generating' ? 'generating' : 'waiting', id).run()
    return getGeneration(env, id)
  }

  const urls = resultUrls(info.resultJson, info.response)
  if (!urls.length) {
    await fail(env, id, 'Kie finished without a result.', info.creditsConsumed ?? null)
    return getGeneration(env, id)
  }
  // Only one request moves the row on to saving and downloads the files.
  const savingAt = Math.max(Date.now(), now + 1)
  const attempts = row.attempts + 1
  const took = await env.DB.prepare("UPDATE generations SET status = 'saving', attempts = ?, checked_at = ? WHERE id = ? AND checked_at = ?").bind(attempts, savingAt, id, now).run()
  if (took.meta.changes !== 1) return getGeneration(env, id)

  const outputs: Output[] = []
  try {
    // All files or none: a partial set is never marked done, the next attempt writes the same keys again.
    for (const [n, { url, hint }] of urls.entries()) {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`)
      const mime = mediaMime(res.headers.get('content-type'), url) ?? (hint === 'audio' ? 'audio/mpeg' : hint === 'video' ? 'video/mp4' : 'image/png')
      const key = `outputs/${id}/${n}.${extFor(mime)}`
      const known = Number(res.headers.get('content-length')) > 0 && !res.headers.get('content-encoding')
      await env.FILES.put(key, known ? res.body : await res.arrayBuffer(), { httpMetadata: { contentType: mime } })
      outputs.push({ key, type: typeFromMime(mime, hint), mime })
    }
    // The main file comes first, before a cover image.
    const rank = { video: 0, audio: 1, image: 2 }
    if (row.kind !== 'image') outputs.sort((a, b) => rank[a.type] - rank[b.type])
    const saved = await env.DB.prepare("UPDATE generations SET status = 'done', outputs = ?, credits = ?, error = NULL, updated_at = ? WHERE id = ? AND deleted = 0")
      .bind(JSON.stringify(outputs), info.creditsConsumed ?? row.estimate, Date.now(), id)
      .run()
    // Deleted while the files were on their way: do not leave them behind.
    if (saved.meta.changes !== 1) await env.FILES.delete(outputs.map((o) => o.key))
  } catch (e) {
    if (attempts >= MAX_SAVE_ATTEMPTS) {
      if (outputs.length) await env.FILES.delete(outputs.map((o) => o.key))
      await fail(env, id, `The result could not be saved after ${attempts} attempts: ${(e as Error).message}`, info.creditsConsumed ?? null)
    } else console.warn(`Saving ${id} failed (attempt ${attempts}):`, (e as Error).message)
  }
  return getGeneration(env, id)
}

/** Finishes open generations nobody is looking at (cron). One after another, to keep memory low. */
export async function refreshOpen(env: Env) {
  const { results } = await env.DB.prepare(`SELECT id FROM generations WHERE deleted = 0 AND status IN ${OPEN} ORDER BY checked_at LIMIT 20`).all<{ id: string }>()
  for (const r of results) await refreshGeneration(env, r.id).catch((e) => console.warn(`cron ${r.id}:`, (e as Error).message))
}

// ---------- Library ----------

export async function listGenerations(env: Env, opts: { cursor?: string; kind?: string; q?: string; limit?: number }): Promise<{ items: Generation[]; next: string | null }> {
  const where = ['deleted = 0']
  const args: unknown[] = []
  const at = opts.cursor?.match(/^(\d+)_(\w+)$/)
  if (at) {
    where.push('(created_at < ? OR (created_at = ? AND id < ?))')
    args.push(Number(at[1]), Number(at[1]), at[2])
  }
  if (opts.kind) {
    where.push('kind = ?')
    args.push(opts.kind)
  }
  if (opts.q) {
    where.push("prompt LIKE ? ESCAPE '\\'")
    args.push(`%${opts.q.slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`)
  }
  const limit = Math.min(Math.max(Math.round(opts.limit || 40), 1), 100)
  const { results } = await env.DB.prepare(`SELECT * FROM generations WHERE ${where.join(' AND ')} ORDER BY created_at DESC, id DESC LIMIT ?`)
    .bind(...args, limit + 1)
    .all<GenRow>()
  const page = results.slice(0, limit)
  const last = page.at(-1)
  return { items: page.map(toGeneration), next: results.length > limit && last ? `${last.created_at}_${last.id}` : null }
}

export async function saveGenerationThumb(env: Env, id: string, thumb: Blob) {
  if (!isThumb(thumb)) throw new HttpError('Not a preview image.', 400)
  if (!(await getGeneration(env, id))) throw new HttpError('This result does not exist.', 404)
  await env.DB.prepare('UPDATE generations SET thumb_key = ? WHERE id = ?').bind(await putThumb(env, id, thumb), id).run()
}

/** Removes the files; the row stays, so the spent total stays right. Files still used as a reference stay too. */
export async function deleteGeneration(env: Env, id: string) {
  const row = await env.DB.prepare('SELECT * FROM generations WHERE id = ? AND deleted = 0').bind(id).first<GenRow>()
  if (!row) return
  // An open task is no longer followed: count its estimate.
  await env.DB.prepare(`UPDATE generations SET deleted = 1, credits = CASE WHEN credits IS NULL AND status IN ${OPEN} THEN estimate ELSE credits END, updated_at = ? WHERE id = ?`)
    .bind(Date.now(), id)
    .run()
  const used = await env.DB.prepare('SELECT r2_key FROM uploads WHERE r2_key LIKE ?').bind(`outputs/${id}/%`).all<{ r2_key: string }>()
  const keep = new Set(used.results.map((r) => r.r2_key))
  const files = (JSON.parse(row.outputs) as Output[]).map((o) => o.key).filter((k) => !keep.has(k))
  if (row.thumb_key && !keep.size) files.push(row.thumb_key)
  if (files.length) await env.FILES.delete(files)
}

/** Name for a downloaded file, e.g. "Prismatelier - Veo 3.1 - 1a2b3c.mp4". */
export async function downloadName(env: Env, key: string) {
  const plain = key.split('/').pop() ?? key
  const m = key.match(/^outputs\/([^/]+)\/(\d+)\.(\w+)$/)
  const row = m && (await env.DB.prepare('SELECT model_id FROM generations WHERE id = ?').bind(m[1]).first<{ model_id: string }>())
  if (!m || !row) return plain
  return `Prismatelier - ${modelById(row.model_id)?.name ?? 'Result'} - ${m[1].slice(0, 6)}${m[2] === '0' ? '' : ` ${Number(m[2]) + 1}`}.${m[3]}`
}

export async function stats(env: Env) {
  const r = await env.DB.prepare('SELECT COALESCE(SUM(CASE WHEN deleted = 0 THEN 1 ELSE 0 END), 0) AS n, COALESCE(SUM(credits), 0) AS credits FROM generations').first<{ n: number; credits: number }>()
  return { generations: r?.n ?? 0, spent: Math.round((r?.credits ?? 0) * 100) / 100 }
}

// ---------- Tasks made elsewhere ----------

function guessKind(kieModel: string): Kind {
  const m = kieModel.toLowerCase()
  if (/sound/.test(m)) return 'sound'
  if (/suno|music/.test(m)) return 'music'
  if (/elevenlabs|tts|speech|dialogue/.test(m)) return 'voice'
  if (/video|veo|kling|seedance|hailuo|wan\/|runway|pixverse|vidu|avatar/.test(m)) return 'video'
  return 'image'
}

function parseInput(param?: string | null): Params {
  try {
    const p = typeof param === 'string' ? JSON.parse(param) : param
    const input = typeof p?.input === 'string' ? JSON.parse(p.input) : p?.input
    return input && typeof input === 'object' ? input : {}
  } catch {
    return {}
  }
}

/** Adds a Kie task made outside this app to the library, by its task id. */
export async function importTask(env: Env, taskId: unknown): Promise<Generation> {
  if (typeof taskId !== 'string' || !/^[\w-]{8,80}$/.test(taskId)) throw new HttpError('That does not look like a Kie task id.', 400)
  const known = await env.DB.prepare('SELECT * FROM generations WHERE task_id = ? AND deleted = 0').bind(taskId).first<GenRow>()
  if (known) return toGeneration(known)
  const info = await taskInfo(env, taskId).catch((e: Error) => {
    if (/recordInfo is null|not found|not exist/i.test(e.message)) throw new HttpError('Kie does not know this task. Check the id; Kie forgets tasks after 14 days.', 404)
    throw e
  })
  const kieModel = info.model ?? 'unknown'
  const def = MODELS.find((m) => m.textModel === kieModel || m.refModel === kieModel)
  const { prompt, text, ...rest } = parseInput(info.param)
  const params = Object.fromEntries(Object.entries(rest).filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v) && String(v).length < 500))
  const id = uid()
  const now = Date.now()
  await env.DB.prepare("INSERT INTO generations (id, created_at, updated_at, model_id, kie_model, kind, prompt, params, task_id, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'waiting')")
    .bind(id, info.createTime || now, now, def?.id ?? kieModel, kieModel, def?.kind ?? guessKind(kieModel), String(prompt ?? text ?? '').slice(0, 8000), JSON.stringify(params), taskId)
    .run()
  return (await refreshGeneration(env, id))!
}
