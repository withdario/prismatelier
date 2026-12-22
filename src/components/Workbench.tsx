// The left side: choose what to make, write the prompt, add references, pick a model, see the price, generate.

import { ChevronRight, ImagePlus, Images, Minus, Plus, X } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type Ref } from 'react'
import { baseParams, kieModelFor, KIND_LABEL, modelById, type Kind } from '@shared/models'
import { styleById, STYLES } from '@shared/styles'
import type { Upload } from '@shared/api'
import { useUpload, useUploads } from '../lib/api'
import { withRefs, type Bench, type Draft } from '../lib/bench'
import { colours, credits, cx, dollars, KIND_ICON, KINDS } from '../lib/util'
import { Beam } from './Beam'
import { ModelPicker } from './ModelPicker'
import { Settings } from './Settings'
import { Dialog } from './ui'

const PLACEHOLDER: Record<Kind, string> = {
  image: 'Describe your picture',
  video: 'Describe the scene and what moves',
  music: 'Describe the song: style, mood, theme',
  voice: 'Write the text to be spoken',
  sound: 'Describe the sound',
}
const IDEAS: Record<Kind, string> = {
  image: 'Calm sea at sunset, thin clouds, wide view',
  video: 'Slow waves at sunset, the camera stays still',
  music: 'Slow piano tune with soft drums for a rainy afternoon',
  voice: 'Welcome to the museum. The tour starts in five minutes.',
  sound: 'An old wooden door creaks open in an empty hall',
}

function RefChooser({ open, onClose, chosen, onToggle }: { open: boolean; onClose: () => void; chosen: Upload[]; onToggle: (u: Upload) => void }) {
  const uploads = useUploads()
  return (
    <Dialog open={open} onClose={onClose} title="Your references" className="chooser">
      {uploads.data?.length ? (
        <div className="ref-grid">
          {uploads.data.map((u) => {
            const on = chosen.some((c) => c.id === u.id)
            return (
              <button key={u.id} type="button" className={cx('ref-tile', on && 'on')} aria-pressed={on} title={u.name} onClick={() => onToggle(u)}>
                <img src={u.thumbUrl ?? u.url} alt={u.name} loading="lazy" />
              </button>
            )
          })}
        </div>
      ) : (
        <p className="muted">Nothing here yet. Pictures you upload as a reference are kept here.</p>
      )}
    </Dialog>
  )
}

export function Workbench({
  bench,
  setBench,
  running,
  busy,
  error,
  setError,
  onGenerate,
  promptRef,
}: {
  bench: Bench
  setBench: (fn: (b: Bench) => Bench) => void
  running: Kind[]
  busy: boolean
  error: string
  setError: (e: string) => void
  onGenerate: () => void
  promptRef: Ref<HTMLTextAreaElement>
}) {
  const { kind } = bench
  const draft = bench.drafts[kind]
  const set = (change: Partial<Draft> | ((d: Draft) => Draft)) => setBench((b) => ({ ...b, drafts: { ...b.drafts, [b.kind]: typeof change === 'function' ? change(b.drafts[b.kind]) : { ...b.drafts[b.kind], ...change } } }))
  const model = modelById(draft.modelId)!
  const hasRefs = draft.refs.length > 0
  const own = draft.params[model.id] ?? {}
  const params = { ...baseParams(model, hasRefs), ...own }
  const style = kind === 'image' ? styleById(draft.style) : undefined
  const length = draft.prompt.trim().length + (style ? style.sentence.length + 9 : 0)
  const price = model.price(params, length) * draft.count
  const takesRefs = kind === 'image' || kind === 'video'
  const missing = model.refsRequired && !hasRefs ? `${model.name} needs a reference picture.` : !model.noPrompt && !draft.prompt.trim() ? 'Write a prompt first.' : model.maxPrompt && length > model.maxPrompt ? `The prompt is too long: ${length} of ${model.maxPrompt} characters.` : ''

  const upload = useUpload()
  const file = useRef<HTMLInputElement>(null)
  const [picking, setPicking] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [dragging, setDragging] = useState(false)

  const addFiles = async (files: File[]) => {
    if (!files.length || !takesRefs) return
    setError('')
    const to = kind
    try {
      const added = await upload.mutateAsync(files)
      setBench((b) => ({ ...b, drafts: { ...b.drafts, [to]: withRefs(b.drafts[to], [...b.drafts[to].refs, ...added], to) } }))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  // Pictures from the clipboard become references, wherever the cursor is.
  const paste = useRef(addFiles)
  useEffect(() => {
    paste.current = addFiles
  })
  useEffect(() => {
    const on = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])]
      if (!files.length) return
      e.preventDefault()
      paste.current(files)
    }
    window.addEventListener('paste', on)
    return () => window.removeEventListener('paste', on)
  }, [])

  const drop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    addFiles([...e.dataTransfer.files])
  }
  const go = () => {
    if (missing) setError(missing)
    else if (!busy) onGenerate()
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) go()
  }

  return (
    <section
      className={cx('bench', dragging && 'dragging')}
      style={colours(kind)}
      aria-label="Create"
      onDragOver={(e) => {
        if (!takesRefs) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDragging(false)}
      onDrop={drop}
    >
      <div className="bench-scroll">
        <h1 className="wordmark">Prismatelier</h1>
        <Beam active={kind} running={running} />
        <div className="kinds" role="tablist" aria-label="What do you want to make?">
          {KINDS.map((k) => {
            const Icon = KIND_ICON[k]
            return (
              <button key={k} type="button" role="tab" aria-selected={k === kind} style={{ '--c': `var(--${k})` } as React.CSSProperties} onClick={() => setBench((b) => ({ ...b, kind: k }))}>
                <Icon />
                {KIND_LABEL[k]}
              </button>
            )
          })}
        </div>

        <div className="block">
          {model.noPrompt ? (
            <p className="muted">{model.name} works on your reference picture and needs no prompt.</p>
          ) : (
            <div className="prompt">
              <textarea ref={promptRef} aria-label="Prompt" placeholder={PLACEHOLDER[kind]} value={draft.prompt} onChange={(e) => set({ prompt: e.target.value })} onKeyDown={keys} rows={4} />
              {!draft.prompt && (
                <button type="button" className="link idea" onClick={() => set({ prompt: IDEAS[kind] })}>
                  Try: {IDEAS[kind]}
                </button>
              )}
            </div>
          )}

          {takesRefs && (
            <div className="refs">
              {draft.refs.map((r) => (
                <span key={r.id} className="ref">
                  <img src={r.thumbUrl ?? r.url} alt={r.name} />
                  <button type="button" aria-label={`Remove ${r.name}`} onClick={() => set((d) => ({ ...d, refs: d.refs.filter((x) => x.id !== r.id) }))}>
                    <X />
                  </button>
                </span>
              ))}
              <button type="button" className="btn soft" disabled={upload.isPending} onClick={() => file.current?.click()}>
                <ImagePlus /> {upload.isPending ? 'Uploading' : hasRefs ? 'Add' : 'Add a reference'}
              </button>
              <button type="button" className="icon-btn" aria-label="Choose from your references" title="Choose from your references" onClick={() => setChoosing(true)}>
                <Images />
              </button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  addFiles([...(e.target.files ?? [])])
                  e.target.value = ''
                }}
              />
            </div>
          )}
        </div>

        <div className="block">
          <h2>Model</h2>
          <button type="button" className="model-button" onClick={() => setPicking(true)}>
            <span>
              <strong>{model.name}</strong>
              <small>{model.priceNote}</small>
            </span>
            <ChevronRight />
          </button>
          {hasRefs && !model.refModel && <p className="error small">This model cannot use your references. Choose another one.</p>}
        </div>

        {kind === 'image' && !model.noPrompt && (
          <div className="block">
            <h2>Style</h2>
            <div className="chips">
              {STYLES.map((s) => (
                <button key={s.id} type="button" className={cx('chip', draft.style === s.id && 'on')} aria-pressed={draft.style === s.id} title={s.sentence} onClick={() => set({ style: draft.style === s.id ? null : s.id })}>
                  {s.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="block">
          <Settings
            key={model.id}
            model={model}
            kieModel={kieModelFor(model, hasRefs)!}
            params={params}
            onChange={(name, value) =>
              set((d) => {
                const next = { ...d.params[model.id], [name]: value }
                if (value === undefined) delete next[name]
                return { ...d, params: { ...d.params, [model.id]: next } }
              })
            }
          />
        </div>
      </div>

      <div className="bench-foot">
        {error && (
          <p className="error small" role="alert">
            {error}
          </p>
        )}
        <div className="row">
          {kind === 'image' && (
            <div className="count" role="group" aria-label="Number of pictures">
              <button type="button" aria-label="Fewer" disabled={draft.count <= 1} onClick={() => set({ count: draft.count - 1 })}>
                <Minus />
              </button>
              <output>{draft.count}</output>
              <button type="button" aria-label="More" disabled={draft.count >= 4} onClick={() => set({ count: draft.count + 1 })}>
                <Plus />
              </button>
            </div>
          )}
          <button type="button" className="btn primary generate" disabled={busy} onClick={go}>
            <span>{busy ? 'Starting' : 'Generate'}</span>
            <small>
              {credits(price)} credits, {dollars(price)}
            </small>
          </button>
        </div>
      </div>

      <ModelPicker
        open={picking}
        onClose={() => setPicking(false)}
        kind={kind}
        value={model.id}
        needsRefs={hasRefs}
        onPick={(modelId) => {
          set({ modelId })
          setPicking(false)
        }}
      />
      <RefChooser open={choosing} onClose={() => setChoosing(false)} chosen={draft.refs} onToggle={(u) => set((d) => (d.refs.some((r) => r.id === u.id) ? { ...d, refs: d.refs.filter((r) => r.id !== u.id) } : withRefs(d, [...d.refs, u], kind)))} />
    </section>
  )
}
