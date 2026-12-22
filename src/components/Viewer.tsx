// One result in full, with everything about it and what you can do next.

import { ChevronLeft, ChevronRight, SplitSquareHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fileUrl, type Generation } from '@shared/api'
import { modelById, VALUE_LABELS } from '@shared/models'
import { styleById } from '@shared/styles'
import { useUploadsById } from '../lib/api'
import { credits, cx, day, dollars, modelName, titleOf } from '../lib/util'
import { AudioPlayer } from './Audio'
import { Dialog, type MenuEntry } from './ui'

function BeforeAfter({ before, after }: { before: string; after: string }) {
  const [at, setAt] = useState(50)
  return (
    <div className="compare">
      <img src={after} alt="After" />
      <img src={before} alt="Before" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
      <i style={{ left: `${at}%` }} />
      <input type="range" min={0} max={100} step={0.2} value={at} aria-label="Before and after" onChange={(e) => setAt(Number(e.target.value))} />
    </div>
  )
}

export function Viewer({ g, actions, onClose, onStep }: { g: Generation | null; actions: (g: Generation, index: number) => MenuEntry[]; onClose: () => void; onStep: (by: number) => void }) {
  const [index, setIndex] = useState(0)
  const [comparing, setComparing] = useState(false)
  const refs = useUploadsById(g?.refIds ?? [])
  useEffect(() => {
    setIndex(0)
    setComparing(false)
  }, [g?.id])
  useEffect(() => {
    if (!g) return
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowLeft') onStep(-1)
      if (e.key === 'ArrowRight') onStep(1)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [g, onStep])
  if (!g) return null

  const out = g.outputs[index] ?? g.outputs[0]
  const style = styleById(g.style)
  const settings = Object.entries(g.params).filter(([, v]) => v !== '' && v !== null && typeof v !== 'object')
  const canCompare = g.kind === 'image' && out?.type === 'image' && refs.data?.length === 1
  return (
    <Dialog open onClose={onClose} title={titleOf(g)} className="viewer" hideTitle kind={g.kind}>
      <div className="stage">
        {canCompare && comparing ? (
          <BeforeAfter before={refs.data![0].url} after={fileUrl(out.key)} />
        ) : out?.type === 'image' ? (
          <img src={fileUrl(out.key)} alt={titleOf(g)} />
        ) : out?.type === 'video' ? (
          <video key={out.key} src={fileUrl(out.key)} controls autoPlay loop playsInline />
        ) : (
          out && (
            <div className="sound">
              {g.outputs.filter((o) => o.type === 'audio').map((o) => (
                <AudioPlayer key={o.key} url={fileUrl(o.key)} label={titleOf(g)} />
              ))}
            </div>
          )
        )}
        <button type="button" className="icon-btn step prev" aria-label="Newer result" onClick={() => onStep(-1)}>
          <ChevronLeft />
        </button>
        <button type="button" className="icon-btn step next" aria-label="Older result" onClick={() => onStep(1)}>
          <ChevronRight />
        </button>
        {out?.type !== 'audio' && g.outputs.length > 1 && (
          <div className="segments pages">
            {g.outputs.map((o, i) => (
              <button key={o.key} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
      <aside>
        <p className="prompt-text">{titleOf(g)}</p>
        {canCompare && (
          <button type="button" className={cx('btn soft', comparing && 'on')} aria-pressed={comparing} onClick={() => setComparing(!comparing)}>
            <SplitSquareHorizontal /> Before and after
          </button>
        )}
        <dl>
          <dt>Model</dt>
          <dd>{modelName(g)}</dd>
          <dt>Cost</dt>
          <dd>
            {credits(g.credits ?? g.estimate ?? 0)} credits, {dollars(g.credits ?? g.estimate ?? 0)}
          </dd>
          <dt>Made</dt>
          <dd>{day(g.createdAt)}</dd>
          {style && (
            <>
              <dt>Style</dt>
              <dd>{style.name}</dd>
            </>
          )}
          {settings.map(([k, v]) => (
            <div key={k} className="contents">
              <dt>{k.replace(/_/g, ' ')}</dt>
              <dd>{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : (VALUE_LABELS[String(v)] ?? String(v))}</dd>
            </div>
          ))}
        </dl>
        {!!refs.data?.length && (
          <div className="refs">
            {refs.data.map((r) => (
              <span key={r.id} className="ref">
                <img src={r.thumbUrl ?? r.url} alt={r.name} title={r.name} />
              </span>
            ))}
          </div>
        )}
        <div className="actions">
          {actions(g, index).map(({ label, icon: Icon, run, danger }, i) => (
            <button key={label} type="button" className={cx('btn', i === 0 && modelById(g.modelId) ? 'primary' : 'soft', danger && 'danger')} onClick={run}>
              <Icon /> {label}
            </button>
          ))}
        </div>
      </aside>
    </Dialog>
  )
}
