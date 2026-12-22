// The right side: everything you ever made, newest first, and your references.

import { CheckSquare, Coins, Download, LogOut, Moon, MoreHorizontal, Search, Sun, Trash2, Upload as UploadIcon, X } from 'lucide-react'
import { zip } from 'fflate'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { fileUrl, type Generation, type Session } from '@shared/api'
import { KIND_LABEL, type Kind } from '@shared/models'
import { logout, useCredits, useDeleteGenerations, useDeleteUpload, useImportTask, useUpload, useUploads } from '../lib/api'
import { colours, credits, cx, dollars, isVisual, KINDS, modelName, ratioOf, saveBlob } from '../lib/util'
import { Tile } from './Tile'
import { confirm, Dialog, Menu, RightClick, type MenuEntry } from './ui'

function useColumns(min: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [n, setN] = useState(3)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => setN(Math.max(1, Math.floor(el.clientWidth / min)))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [min])
  return [ref, n] as const
}

/** Sorts the tiles into columns, each into the shortest one, so the newest stay on top. */
function Wall({ items, children }: { items: Generation[]; children: (g: Generation) => ReactNode }) {
  const [ref, n] = useColumns(250)
  const columns = useMemo(() => {
    const cols = Array.from({ length: n }, () => ({ height: 0, items: [] as Generation[] }))
    for (const g of items) {
      const col = cols.reduce((a, b) => (b.height < a.height - 0.01 ? b : a))
      col.items.push(g)
      col.height += (isVisual(g) && g.status !== 'failed' ? 1 / ratioOf(g.params, g.kind) : 0.5) + 0.16
    }
    return cols
  }, [items, n])
  return (
    <div ref={ref} className="wall">
      {columns.map((c, i) => (
        <div key={i}>{c.items.map(children)}</div>
      ))}
    </div>
  )
}

function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const job = useImportTask()
  const [id, setId] = useState('')
  return (
    <Dialog open={open} onClose={onClose} title="Bring in a Kie task" className="small">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          job.mutate(id.trim(), {
            onSuccess: () => {
              setId('')
              onClose()
            },
          })
        }}
      >
        <p className="muted">Made something on kie.ai or with a script? Enter its task id and it joins your library. Kie keeps results for 14 days.</p>
        <input aria-label="Task id" placeholder="Task id" value={id} onChange={(e) => setId(e.target.value)} />
        {job.error && <p className="error small">{job.error.message}</p>}
        <div className="row end">
          <button className="btn primary" disabled={!id.trim() || job.isPending}>
            {job.isPending ? 'Fetching' : 'Bring in'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export interface Filter {
  kind: Kind | null
  q: string
}

export function Library({
  session,
  items,
  loading,
  problem,
  more,
  loadMore,
  filter,
  setFilter,
  actions,
  onOpen,
  onRetry,
}: {
  session: Session
  items: Generation[]
  loading: boolean
  problem: string
  more: boolean
  loadMore: () => void
  filter: Filter
  setFilter: (f: Filter) => void
  actions: (g: Generation, index: number) => MenuEntry[]
  onOpen: (g: Generation) => void
  onRetry: (g: Generation) => void
}) {
  const [tab, setTab] = useState<'results' | 'references'>('results')
  const [text, setText] = useState(filter.q)
  const [selecting, setSelecting] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [note, setNote] = useState('')
  const [importing, setImporting] = useState(false)
  const [theme, setTheme] = useState(document.documentElement.dataset.theme)
  const balance = useCredits().data
  const remove = useDeleteGenerations()

  useEffect(() => {
    if (text === filter.q) return
    const t = setTimeout(() => setFilter({ ...filter, q: text }), 250)
    return () => clearTimeout(t)
  }, [text, filter, setFilter])

  const flip = () => {
    const next = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.setItem('prismatelier-theme', next)
    } catch {
      // Without storage the choice lasts until the tab closes.
    }
    setTheme(next)
  }
  const stop = () => {
    setSelecting(false)
    setPicked(new Set())
    setNote('')
  }
  const toggle = (id: string) =>
    setPicked((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const chosen = items.filter((g) => picked.has(g.id))

  const download = async () => {
    try {
      const files: Record<string, Uint8Array> = {}
      const all = chosen.flatMap((g) => g.outputs.map((o, i) => ({ o, name: `${modelName(g)} - ${g.id.slice(0, 6)}${i ? ` ${i + 1}` : ''}.${o.key.split('.').pop()}` })))
      for (const [i, { o, name }] of all.entries()) {
        setNote(`Loading ${i + 1} of ${all.length}`)
        const res = await fetch(fileUrl(o.key))
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        files[name] = new Uint8Array(await res.arrayBuffer())
      }
      // The files are compressed already, so the archive only collects them.
      const data = await new Promise<Uint8Array>((ok, no) => zip(files, { level: 0 }, (e, d) => (e ? no(e) : ok(d))))
      saveBlob(new Blob([data as BlobPart], { type: 'application/zip' }), 'Prismatelier.zip')
      stop()
    } catch (e) {
      setNote(`The download did not work: ${(e as Error).message}`)
    }
  }
  const removeChosen = async () => {
    const n = chosen.length
    if (!(await confirm({ title: `Delete ${n} ${n === 1 ? 'result' : 'results'}?`, text: 'The files are removed for good.', action: 'Delete' }))) return
    remove.mutate(chosen.map((g) => g.id), { onSuccess: stop, onError: (e) => setNote(e.message) })
  }

  return (
    <section className="library" aria-label="Library">
      <header>
        <div className="row spread">
          <div className="tabs">
            {(['results', 'references'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tab === t}
                onClick={() => {
                  setTab(t)
                  stop()
                }}
              >
                {t === 'results' ? 'Library' : 'References'}
              </button>
            ))}
          </div>
          <div className="row">
            {balance && (
              <span className="balance" title={`Spent so far: ${credits(balance.spent)} credits, ${dollars(balance.spent)}`}>
                <Coins />
                {balance.balance === null ? 'No balance' : <><b>{credits(balance.balance)}</b> credits</>}
              </span>
            )}
            {session.demo && (
              <span className="demo" title="Results are samples. Nothing is sent and nothing is paid.">
                Demo
              </span>
            )}
            <button type="button" className="icon-btn" aria-label={theme === 'dark' ? 'Light colours' : 'Dark colours'} onClick={flip}>
              {theme === 'dark' ? <Sun /> : <Moon />}
            </button>
            <Menu
              trigger={
                <button type="button" className="icon-btn" aria-label="More">
                  <MoreHorizontal />
                </button>
              }
              items={[
                { label: 'Bring in a Kie task', icon: Download, run: () => setImporting(true) },
                ...(session.local ? [] : [{ label: 'Sign out', icon: LogOut, run: () => logout().then(() => location.reload()) }]),
              ]}
            />
          </div>
        </div>
        {tab === 'results' && (
          <div className="row spread filters">
            <div className="chips">
              {[null, ...KINDS].map((k) => (
                <button key={k ?? 'all'} type="button" className={cx('chip', filter.kind === k && 'on')} aria-pressed={filter.kind === k} style={k ? colours(k) : undefined} onClick={() => setFilter({ ...filter, kind: k })}>
                  {k ? KIND_LABEL[k] : 'All'}
                </button>
              ))}
            </div>
            <div className="row">
              <label className="search">
                <Search />
                <input type="search" aria-label="Search prompts" placeholder="Search prompts" value={text} onChange={(e) => setText(e.target.value)} />
              </label>
              <button type="button" className="btn soft" aria-pressed={selecting} disabled={!items.length} onClick={() => (selecting ? stop() : setSelecting(true))}>
                <CheckSquare /> {selecting ? 'Done' : 'Select'}
              </button>
            </div>
          </div>
        )}
      </header>

      <div className="library-scroll">
        {tab === 'references' ? (
          <References />
        ) : (
          <>
            {problem && <p className="error">{problem}</p>}
            {!loading && !problem && !items.length && (
              <div className="empty">
                <strong>{filter.q || filter.kind ? 'Nothing found' : 'Your library is empty'}</strong>
                <p className="muted">{filter.q || filter.kind ? 'Try another word or another filter.' : 'Write a prompt to start. Everything you make stays here, with its prompt and its price.'}</p>
              </div>
            )}
            <Wall items={items}>
              {(g) => (
                <RightClick key={g.id} items={actions(g, 0)}>
                  <div>
                    <Tile g={g} selecting={selecting} selected={picked.has(g.id)} onOpen={() => onOpen(g)} onToggle={() => toggle(g.id)} onRetry={() => onRetry(g)} />
                  </div>
                </RightClick>
              )}
            </Wall>
            {more && (
              <button type="button" className="btn soft more" onClick={loadMore}>
                Show older results
              </button>
            )}
          </>
        )}
      </div>

      {selecting && (
        <div className="selection" role="toolbar" aria-label="Selected results">
          <span>{note || `${picked.size} selected`}</span>
          <button type="button" className="btn soft" onClick={() => setPicked(new Set(items.map((g) => g.id)))}>
            All
          </button>
          <button type="button" className="btn soft" disabled={!chosen.length} onClick={download}>
            <Download /> Download
          </button>
          <button type="button" className="btn soft danger" disabled={!chosen.length || remove.isPending} onClick={removeChosen}>
            <Trash2 /> Delete
          </button>
          <button type="button" className="icon-btn" aria-label="Stop selecting" onClick={stop}>
            <X />
          </button>
        </div>
      )}
      <ImportDialog open={importing} onClose={() => setImporting(false)} />
    </section>
  )
}

function References() {
  const uploads = useUploads()
  const upload = useUpload()
  const remove = useDeleteUpload()
  const file = useRef<HTMLInputElement>(null)
  const drop = async (id: string, name: string) => {
    if (await confirm({ title: 'Delete this reference?', text: `${name} is removed for good. Results made with it stay.`, action: 'Delete' })) remove.mutate(id)
  }
  const problem = upload.error ?? remove.error ?? uploads.error
  return (
    <>
      <div className="row spread">
        <p className="muted">Pictures you use again and again: a product, a room, a drawing style.</p>
        <button type="button" className="btn soft" disabled={upload.isPending} onClick={() => file.current?.click()}>
          <UploadIcon /> {upload.isPending ? 'Uploading' : 'Upload'}
        </button>
        <input
          ref={file}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            upload.mutate([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </div>
      {problem && <p className="error">{problem.message}</p>}
      <div className="ref-grid big">
        {uploads.data?.map((u) => (
          <RightClick
            key={u.id}
            items={[
              { label: 'Download', icon: Download, run: () => window.open(`${u.url}?download`, '_self') },
              { label: 'Delete', icon: Trash2, danger: true, run: () => drop(u.id, u.name) },
            ]}
          >
            <figure className="ref-tile">
              <img src={u.thumbUrl ?? u.url} alt={u.name} loading="lazy" />
              <figcaption>{u.name}</figcaption>
              <button type="button" className="icon-btn" aria-label={`Delete ${u.name}`} onClick={() => drop(u.id, u.name)}>
                <Trash2 />
              </button>
            </figure>
          </RightClick>
        ))}
      </div>
      {uploads.data?.length === 0 && (
        <div className="empty">
          <strong>No references yet</strong>
          <p className="muted">Upload pictures here, or drop them on the prompt.</p>
        </div>
      )}
    </>
  )
}
