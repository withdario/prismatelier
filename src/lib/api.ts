import { useEffect, useRef } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query'
import type { CreditInfo, Field, Generation, Session, Upload } from '@shared/api'
import type { Kind, Params } from '@shared/models'
import { fileUrl } from '@shared/api'
import { isOpen, makeThumb } from './util'

let onSignedOut = () => {}
export const setSignedOutHandler = (fn: () => void) => (onSignedOut = fn)

export async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init).catch(() => {
    throw new Error('No connection to the server.')
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    if (res.status === 401) onSignedOut()
    throw new Error(body.error || `Error ${res.status}`)
  }
  return body as T
}

const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export const useSession = () => useQuery({ queryKey: ['session'], queryFn: () => req<Session>('/api/session') })
export const login = (password: string) => req('/api/login', post({ password }))
export const logout = () => req('/api/logout', { method: 'POST' })

export const useCredits = () => useQuery({ queryKey: ['credits'], queryFn: () => req<CreditInfo>('/api/credits'), refetchInterval: 60_000 })

export const useSchema = (kieModel: string | undefined) =>
  useQuery({ queryKey: ['schema', kieModel], queryFn: () => req<Field[]>(`/api/schema/${kieModel}`), enabled: !!kieModel, staleTime: 3600_000 })

// ---------- Results ----------

interface Page {
  items: Generation[]
  next: string | null
}
type Pages = InfiniteData<Page>

export function useLibrary(kind: Kind | null, q: string) {
  return useInfiniteQuery({
    queryKey: ['library', kind, q],
    queryFn: ({ pageParam }) => {
      const p = new URLSearchParams({ limit: '40' })
      if (kind) p.set('kind', kind)
      if (q) p.set('q', q)
      if (pageParam) p.set('cursor', pageParam)
      return req<Page>(`/api/generations?${p}`)
    },
    initialPageParam: '',
    getNextPageParam: (last) => last.next,
    placeholderData: (previous) => previous,
  })
}

/** Follows the running generations in the list until they are done. */
export function useFollow(items: Generation[]) {
  const qc = useQueryClient()
  const open = items.filter(isOpen).map((g) => g.id).join(',')
  useEffect(() => {
    if (!open) return
    let stopped = false
    let timer = 0
    const round = async () => {
      const news = await Promise.all(open.split(',').map((id) => req<Generation>(`/api/generations/${id}`).catch(() => null)))
      if (stopped) return
      qc.setQueriesData<Pages>({ queryKey: ['library'] }, (d) => d && { ...d, pages: d.pages.map((p) => ({ ...p, items: p.items.map((g) => news.find((n) => n?.id === g.id) ?? g) })) })
      if (news.some((n) => n && !isOpen(n))) qc.invalidateQueries({ queryKey: ['credits'] })
      timer = window.setTimeout(round, 2200)
    }
    timer = window.setTimeout(round, 1200)
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [open, qc])
}

/** Makes missing previews one by one, so the wall does not load every picture in full size again. */
export function useThumbs(items: Generation[]) {
  const qc = useQueryClient()
  const tried = useRef(new Set<string>())
  const next = items.find((g) => g.status === 'done' && !g.thumbUrl && g.kind === 'image' && g.outputs[0]?.type === 'image' && !tried.current.has(g.id))
  useEffect(() => {
    if (!next) return
    tried.current.add(next.id)
    ;(async () => {
      const file = await (await fetch(fileUrl(next.outputs[0].key))).blob()
      // PNG files may be cut-outs; a JPEG preview would lose the transparency.
      const thumb = file.size > 300_000 && file.type !== 'image/png' ? await makeThumb(file) : null
      if (thumb) await req(`/api/generations/${next.id}/thumb`, { method: 'PUT', headers: { 'content-type': 'image/jpeg' }, body: thumb })
    })().catch(() => {}).finally(() => qc.invalidateQueries({ queryKey: ['library'] }))
  }, [next, qc])
}

export interface GenerateInput {
  modelId: string
  prompt: string
  style: string | null
  params: Params
  refIds: string[]
  count: number
}

/** Refreshes everything that shows results after `fn` ran. */
function useLibraryMutation<In, Out>(fn: (v: In) => Promise<Out>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['library'] })
      qc.invalidateQueries({ queryKey: ['credits'] })
    },
  })
}

export const useGenerate = () => useLibraryMutation((v: GenerateInput) => req<Generation[]>('/api/generations', post(v)))
export const useImportTask = () => useLibraryMutation((taskId: string) => req<Generation>('/api/import', post({ taskId })))
export const useDeleteGenerations = () =>
  useLibraryMutation(async (ids: string[]) => {
    for (const id of ids) await req(`/api/generations/${id}`, { method: 'DELETE' })
  })

// ---------- References ----------

export const useUploads = () => useQuery({ queryKey: ['uploads'], queryFn: () => req<Upload[]>('/api/uploads') })
export const useUploadsById = (ids: string[]) =>
  useQuery({ queryKey: ['uploads', ids.join(',')], queryFn: () => req<Upload[]>(`/api/uploads?ids=${ids.join(',')}`), enabled: ids.length > 0 })
export const uploadsById = (ids: string[]) => (ids.length ? req<Upload[]>(`/api/uploads?ids=${ids.join(',')}`) : Promise.resolve([]))

export const referenceFrom = (g: Generation, index = 0) => req<Upload>(`/api/generations/${g.id}/reference?index=${index}`, { method: 'POST' })

export function useUpload() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (files: File[]) => {
      const out: Upload[] = []
      for (const file of files) {
        const form = new FormData()
        form.append('file', file)
        const thumb = file.type === 'image/png' && file.size < 300_000 ? null : await makeThumb(file, 480)
        if (thumb) form.append('thumb', thumb, 'thumb.jpg')
        out.push(await req<Upload>('/api/uploads', { method: 'POST', body: form }))
      }
      return out
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['uploads'] }),
  })
}

export function useDeleteUpload() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: (id: string) => req(`/api/uploads/${id}`, { method: 'DELETE' }), onSettled: () => qc.invalidateQueries({ queryKey: ['uploads'] }) })
}
