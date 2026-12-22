// One result on the wall: a picture, a clip, a sound, or a generation that is still running.

import { Check, Clapperboard, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fileUrl, type Generation } from '@shared/api'
import { modelById } from '@shared/models'
import { colours, credits, cx, isOpen, isVisual, modelName, ratioOf, titleOf } from '../lib/util'
import { AudioPlayer } from './Audio'

function Running({ g }: { g: Generation }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [])
  const passed = Math.max(0, Math.round((now - g.createdAt) / 1000))
  const usual = modelById(g.modelId)?.seconds ?? 60
  return (
    <div className="running" style={isVisual(g) ? { aspectRatio: ratioOf(g.params, g.kind) } : { height: 132 }}>
      <i />
      <i />
      <i />
      <div>
        <strong>{g.status === 'saving' ? 'Saving' : `${passed} s`}</strong>
        <span>{passed > usual * 2 ? 'Kie needs longer than usual' : `usually about ${usual} s`}</span>
      </div>
    </div>
  )
}

/** Plays while the mouse is over it; shows its first frame otherwise. */
function Clip({ g }: { g: Generation }) {
  const video = useRef<HTMLVideoElement>(null)
  return (
    <video
      ref={video}
      src={`${fileUrl(g.outputs[0].key)}#t=0.01`}
      style={{ aspectRatio: ratioOf(g.params, g.kind) }}
      muted
      loop
      playsInline
      preload="metadata"
      onMouseEnter={() => video.current?.play().catch(() => {})}
      onMouseLeave={() => video.current?.pause()}
    />
  )
}

export function Tile({ g, selecting, selected, onOpen, onToggle, onRetry }: { g: Generation; selecting: boolean; selected: boolean; onOpen: () => void; onToggle: () => void; onRetry: () => void }) {
  const first = g.outputs[0]
  const [ratio, setRatio] = useState(() => ratioOf(g.params, g.kind))
  const click = selecting ? onToggle : onOpen
  return (
    <article className={cx('tile', g.kind, selected && 'selected')} style={colours(g.kind)} data-id={g.id}>
      {isOpen(g) ? (
        <Running g={g} />
      ) : g.status === 'failed' ? (
        <div className="failed">
          <strong>That did not work</strong>
          <p>{g.error}</p>
          {modelById(g.modelId) && (
            <button type="button" className="btn soft" onClick={onRetry}>
              <RotateCcw /> Try again
            </button>
          )}
        </div>
      ) : first?.type === 'audio' ? (
        <div className="sound">
          <button type="button" className="sound-title" onClick={click}>
            {titleOf(g)}
          </button>
          {g.outputs.filter((o) => o.type === 'audio').map((o) => (
            <AudioPlayer key={o.key} url={fileUrl(o.key)} label={titleOf(g)} />
          ))}
        </div>
      ) : (
        <button type="button" className="media" aria-label={titleOf(g)} onClick={click}>
          {first?.type === 'video' && <Clapperboard className="badge" />}
          {first?.type === 'video' ? (
            <Clip g={g} />
          ) : (
            first && <img src={g.thumbUrl ?? fileUrl(first.key)} alt={titleOf(g)} loading="lazy" style={{ aspectRatio: ratio }} onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
          )}
          <span className="caption">{titleOf(g)}</span>
        </button>
      )}
      <footer>
        <span>{modelName(g)}</span>
        <span>{credits(g.credits ?? g.estimate ?? 0)} credits</span>
      </footer>
      {selecting && (
        <button type="button" className="tick" aria-pressed={selected} aria-label={`Select: ${titleOf(g)}`} onClick={onToggle}>
          {selected && <Check />}
        </button>
      )}
    </article>
  )
}
