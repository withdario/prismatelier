// All models of one kind side by side: what a run costs with the usual settings, how fast, how good, how bad.

import { Check } from 'lucide-react'
import { useState } from 'react'
import { baseParams, KIND_LABEL, MODELS, type Kind, type ModelDef } from '@shared/models'
import { credits, cx, dollars } from '../lib/util'
import { Dialog } from './ui'

const SORTS = { listed: 'Suggested', price: 'Cheapest', speed: 'Fastest' }
const SPEED = { fast: 3, medium: 2, slow: 1 }
const startPrice = (m: ModelDef) => m.price(baseParams(m, false), 200)

function Dots({ value, of, label }: { value: number; of: number; label: string }) {
  return (
    <span className="dots" role="img" aria-label={label} title={label}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={cx(i < value && 'on')} />
      ))}
    </span>
  )
}

export function ModelPicker({ open, onClose, kind, value, needsRefs, onPick }: { open: boolean; onClose: () => void; kind: Kind; value: string; needsRefs: boolean; onPick: (id: string) => void }) {
  const [sort, setSort] = useState<keyof typeof SORTS>('listed')
  const models = MODELS.filter((m) => m.kind === kind)
  if (sort === 'price') models.sort((a, b) => startPrice(a) - startPrice(b))
  if (sort === 'speed') models.sort((a, b) => a.seconds - b.seconds)
  return (
    <Dialog open={open} onClose={onClose} title={`${KIND_LABEL[kind]} models`} className="picker" kind={kind}>
      <div className="picker-bar">
        <p className="muted small">Prices are for one run with the usual settings. 1 credit is about $0.005.</p>
        <div className="segments">
          {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} onClick={() => setSort(s)}>
              {SORTS[s]}
            </button>
          ))}
        </div>
      </div>
      <ul className="models">
        {models.map((m) => (
          <li key={m.id}>
            <button type="button" className={cx('model', m.id === value && 'on')} aria-pressed={m.id === value} onClick={() => onPick(m.id)}>
              <span className="model-name">
                <strong>
                  {m.name} {m.id === value && <Check />}
                </strong>
                <small>
                  {m.maker}
                  {m.badge && <em>{m.badge}</em>}
                </small>
              </span>
              <span className="model-price" title={m.priceNote}>
                <strong>{credits(startPrice(m))}</strong>
                <small>{dollars(startPrice(m))}</small>
              </span>
              <span className="model-facts">
                <span>
                  Speed <Dots value={SPEED[m.speed]} of={3} label={`Speed: ${m.speed}, about ${m.seconds} seconds`} />
                </span>
                {m.text && (
                  <span>
                    Lettering <Dots value={m.text} of={5} label={`Text inside the image: ${m.text} of 5`} />
                  </span>
                )}
              </span>
              <span className="model-notes">
                <span className="good">{m.good.join('. ')}.</span>
                <span className="weak">{m.weak.join('. ')}.</span>
                {needsRefs && !m.refModel && <span className="error">Cannot use your references.</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
