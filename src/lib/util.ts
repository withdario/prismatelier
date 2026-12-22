import type { Generation } from '@shared/api'
import { CREDIT_USD, KIND_LABEL, modelById, type Kind, type Params } from '@shared/models'
import type { CSSProperties } from 'react'
import { AudioLines, Clapperboard, Image, Mic, Music, type LucideIcon } from 'lucide-react'

export const KINDS: Kind[] = ['image', 'video', 'music', 'voice', 'sound']
export const KIND_ICON: Record<Kind, LucideIcon> = { image: Image, video: Clapperboard, music: Music, voice: Mic, sound: AudioLines }

/** The colours of one kind, for everything inside an element. */
export const colours = (kind: Kind) => ({ '--accent': `var(--${kind})`, '--on-accent': `var(--on-${kind})` }) as CSSProperties

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

export const credits = (n: number) => (Math.round(n * 10) / 10).toLocaleString('en', { maximumFractionDigits: 1 })
export const dollars = (n: number) => `$${(n * CREDIT_USD).toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: n * CREDIT_USD < 0.1 ? 3 : 2 })}`
export const day = (t: number) => new Date(t).toLocaleString('en', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export const isOpen = (g: Generation) => g.status === 'waiting' || g.status === 'generating' || g.status === 'saving'
export const isVisual = (g: Generation) => g.kind === 'image' || g.kind === 'video'
export const modelName = (g: Generation) => modelById(g.modelId)?.name ?? g.modelId
export const titleOf = (g: Generation) => g.prompt || modelById(g.modelId)?.name || KIND_LABEL[g.kind]

/** Width divided by height, from settings such as aspect_ratio "16:9"; a guess until the file is there. */
export function ratioOf(params: Params, kind: Kind) {
  const m = String(params.aspect_ratio ?? params.image_size ?? '').match(/^(\d+):(\d+)$/)
  return m ? Number(m[1]) / Number(m[2]) : kind === 'video' ? 16 / 9 : 1
}

/** A preview of at most 900 pixels as JPEG, or null when the browser cannot read the file. */
export async function makeThumb(file: Blob, size = 900): Promise<Blob | null> {
  if (!file.type.startsWith('image/')) return null
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, size / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bmp.width * scale))
    canvas.height = Math.max(1, Math.round(bmp.height * scale))
    const c = canvas.getContext('2d')!
    c.fillStyle = '#fff'
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    // Pictures with transparent parts keep their original in the library.
    bmp.close()
    return await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
  } catch {
    return null
  }
}

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
