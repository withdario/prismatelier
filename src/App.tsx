import { useQueryClient } from '@tanstack/react-query'
import { Clapperboard, Download, ImagePlus, PenLine, RotateCcw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fileUrl, type Generation, type Session } from '@shared/api'
import { modelById, type Kind } from '@shared/models'
import { Gate } from './components/Gate'
import { Library, type Filter } from './components/Library'
import { confirm, ConfirmHost, type MenuEntry } from './components/ui'
import { Viewer } from './components/Viewer'
import { Workbench } from './components/Workbench'
import { referenceFrom, setSignedOutHandler, uploadsById, useDeleteGenerations, useFollow, useGenerate, useLibrary, useSession, useThumbs } from './lib/api'
import { FIRST_MODEL, loadBench, saveBench, withRefs, type Bench } from './lib/bench'
import { isOpen } from './lib/util'

export default function App() {
  const qc = useQueryClient()
  const session = useSession()
  useEffect(() => {
    setSignedOutHandler(() => qc.invalidateQueries({ queryKey: ['session'] }))
  }, [qc])
  if (session.isError) return <p className="offline">The server does not answer. Is it still running?</p>
  if (!session.data) return null
  if (session.data.state !== 'open') return <Gate setup={session.data.state === 'setup'} />
  return <Studio session={session.data} />
}

function Studio({ session }: { session: Session }) {
  const [bench, setBench] = useState<Bench>(loadBench)
  const [filter, setFilter] = useState<Filter>({ kind: null, q: '' })
  const [viewing, setViewing] = useState<string | null>(null)
  const [error, setError] = useState('')
  const prompt = useRef<HTMLTextAreaElement>(null)
  useEffect(() => saveBench(bench), [bench])
  useEffect(() => setError(''), [bench])

  const library = useLibrary(filter.kind, filter.q)
  const items = useMemo(() => library.data?.pages.flatMap((p) => p.items) ?? [], [library.data])
  useFollow(items)
  useThumbs(items)
  const generate = useGenerate()
  const remove = useDeleteGenerations()
  const running = [...new Set(items.filter(isOpen).map((g) => g.kind))]

  const start = async () => {
    const d = bench.drafts[bench.kind]
    const model = modelById(d.modelId)!
    // Show the new result even when a filter would hide it.
    setFilter((f) => (f.q || (f.kind && f.kind !== bench.kind) ? { kind: null, q: '' } : f))
    try {
      await generate.mutateAsync({ modelId: d.modelId, prompt: d.prompt, style: d.style, params: d.params[d.modelId] ?? {}, refIds: model.refModel ? d.refs.map((r) => r.id) : [], count: bench.kind === 'image' ? d.count : 1 })
      const wall = document.querySelector('.library')
      if (matchMedia('(max-width: 800px)').matches) wall?.scrollIntoView({ behavior: 'smooth' })
      else wall?.querySelector('.library-scroll')?.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const change = useCallback((kind: Kind, fn: (d: Bench['drafts'][Kind]) => Bench['drafts'][Kind]) => {
    setBench((b) => ({ kind, drafts: { ...b.drafts, [kind]: fn(b.drafts[kind]) } }))
    setViewing(null)
    // On a phone the workbench is above the library.
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setTimeout(() => prompt.current?.focus({ preventScroll: true }), 80)
  }, [])
  const attempt = (job: Promise<void>) => job.catch((e: Error) => setTimeout(() => setError(e.message), 50))

  const actions = useCallback(
    (g: Generation, index: number): MenuEntry[] => {
      const out = g.outputs[index]
      const list: MenuEntry[] = []
      const picture = g.status === 'done' && out?.type === 'image'
      if (picture) {
        list.push({
          label: 'Edit this picture',
          icon: PenLine,
          run: () =>
            attempt(
              referenceFrom(g, index).then((r) =>
                change('image', (d) => {
                  const next = withRefs(d, [r], 'image')
                  return { ...(modelById(next.modelId)?.noPrompt ? { ...next, modelId: FIRST_MODEL.image } : next), prompt: '', style: null }
                }),
              ),
            ),
        })
        list.push({ label: 'Add as a reference', icon: ImagePlus, run: () => attempt(referenceFrom(g, index).then((r) => change('image', (d) => withRefs(d, [...d.refs.filter((x) => x.id !== r.id), r], 'image')))) })
        list.push({ label: 'Make a video from it', icon: Clapperboard, run: () => attempt(referenceFrom(g, index).then((r) => change('video', (d) => withRefs(d, [r], 'video')))) })
      }
      if (modelById(g.modelId))
        list.push({
          label: 'Use prompt and settings again',
          icon: RotateCcw,
          run: () =>
            attempt(
              uploadsById(g.refIds).then((refs) => change(g.kind, (d) => ({ ...d, prompt: g.prompt, style: g.style, modelId: g.modelId, params: { ...d.params, [g.modelId]: g.params }, refs }))),
            ),
        })
      if (out)
        list.push({
          label: 'Download',
          icon: Download,
          run: () => {
            const a = document.createElement('a')
            a.href = `${fileUrl(out.key)}?download`
            a.download = ''
            a.click()
          },
        })
      list.push({
        label: 'Delete',
        icon: Trash2,
        danger: true,
        run: async () => {
          if (!(await confirm({ title: 'Delete this result?', text: isOpen(g) ? 'It is still running. Kie charges for it anyway.' : 'The file is removed for good.', action: 'Delete' }))) return
          setViewing(null)
          remove.mutate([g.id], { onError: (e) => setError(e.message) })
        },
      })
      return list
    },
    [change, remove],
  )

  const shown = items.filter((g) => g.status === 'done')
  const at = shown.findIndex((g) => g.id === viewing)
  const step = (by: number) => {
    const next = shown[at + by]
    if (next) setViewing(next.id)
  }

  return (
    <div className="app">
      <Workbench bench={bench} setBench={setBench} running={running} busy={generate.isPending} error={error} setError={setError} onGenerate={start} promptRef={prompt} />
      <Library
        session={session}
        items={items}
        loading={library.isLoading}
        problem={library.error?.message ?? ''}
        more={library.hasNextPage}
        loadMore={() => library.fetchNextPage()}
        filter={filter}
        setFilter={setFilter}
        actions={actions}
        onOpen={(g) => setViewing(g.id)}
        onRetry={(g) => generate.mutate({ modelId: g.modelId, prompt: g.prompt, style: g.style, params: g.params, refIds: g.refIds, count: 1 }, { onError: (e) => setError(e.message) })}
      />
      <Viewer g={shown[at] ?? null} actions={actions} onClose={() => setViewing(null)} onStep={step} />
      <ConfirmHost />
    </div>
  )
}
