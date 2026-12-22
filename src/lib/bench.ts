// The state of the workbench: one draft per kind, kept in the browser between visits.

import type { Upload } from '@shared/api'
import { MODELS, modelById, type Kind, type Params } from '@shared/models'
import { styleById } from '@shared/styles'
import { KINDS } from './util'

export interface Draft {
  prompt: string
  modelId: string
  /** Settings per model, so switching back and forth loses nothing. */
  params: Record<string, Params>
  refs: Upload[]
  style: string | null
  count: number
}

export type Bench = { kind: Kind; drafts: Record<Kind, Draft> }

export const FIRST_MODEL: Record<Kind, string> = { image: 'nano-banana-2-1', video: 'seedance-2-mini', music: 'suno-music', voice: 'eleven-turbo', sound: 'suno-sounds' }

export const blank = (kind: Kind): Draft => ({ prompt: '', modelId: FIRST_MODEL[kind], params: {}, refs: [], style: null, count: 1 })

const KEY = 'prismatelier-bench'
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)

/** Reads the saved drafts and keeps only values of the right shape. */
export function loadBench(): Bench {
  let raw: unknown
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  } catch {
    raw = null
  }
  const saved = isObject(raw) ? raw : {}
  const all = isObject(saved.drafts) ? saved.drafts : {}
  const drafts = {} as Record<Kind, Draft>
  for (const kind of KINDS) {
    const d = isObject(all[kind]) ? (all[kind] as Partial<Draft>) : {}
    drafts[kind] = {
      prompt: typeof d.prompt === 'string' ? d.prompt : '',
      modelId: MODELS.some((m) => m.id === d.modelId && m.kind === kind) ? d.modelId! : FIRST_MODEL[kind],
      params: isObject(d.params) ? (Object.fromEntries(Object.entries(d.params).filter(([id, p]) => modelById(id) && isObject(p))) as Record<string, Params>) : {},
      refs: Array.isArray(d.refs) ? d.refs.filter((r) => isObject(r) && typeof r.id === 'string' && typeof r.url === 'string') : [],
      style: styleById(d.style)?.id ?? null,
      count: [1, 2, 3, 4].includes(Number(d.count)) ? Number(d.count) : 1,
    }
  }
  return { kind: KINDS.includes(saved.kind as Kind) ? (saved.kind as Kind) : 'image', drafts }
}

export function saveBench(b: Bench) {
  try {
    localStorage.setItem(KEY, JSON.stringify(b))
  } catch {
    // Private windows may refuse storage; the drafts then last until the tab closes.
  }
}

/** The draft with these references, on a model that can use them. */
export function withRefs(draft: Draft, refs: Upload[], kind: Kind): Draft {
  const model = modelById(draft.modelId)
  const usable = model?.refModel ? model : modelById(FIRST_MODEL[kind])
  return { ...draft, modelId: usable!.id, refs: refs.slice(-(usable!.maxRefs ?? 1)) }
}
