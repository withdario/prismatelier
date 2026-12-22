// The settings of a model. They come from Kie's own description of the model, so new ones appear by themselves.

import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import type { Field } from '@shared/api'
import { VALUE_LABELS, type ModelDef, type Params } from '@shared/models'
import { useSchema } from '../lib/api'
import { cx } from '../lib/util'

const MAIN = ['aspect_ratio', 'image_size', 'resolution', 'size', 'quality', 'model', 'duration', 'voice', 'instrumental', 'upscale_factor', 'sound_loop', 'generate_audio', 'audio']
const nameOf = (v: unknown) => VALUE_LABELS[String(v)] ?? String(v)

function RatioIcon({ value }: { value: string }) {
  const [w, h] = value.split(':').map(Number)
  if (!w || !h) return null
  const k = 13 / Math.max(w, h)
  return <i className="ratio" style={{ width: Math.max(4, w * k), height: Math.max(4, h * k) }} />
}

function Control({ field: f, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  if (f.type === 'boolean')
    return (
      <label className="setting inline">
        <span>{f.label}</span>
        <input type="checkbox" role="switch" className="switch" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
      </label>
    )
  if (f.type === 'enum' && f.options) {
    const ratios = f.name === 'aspect_ratio' || f.name === 'image_size'
    // Few short values are buttons, everything else is a list.
    if (f.options.length <= (ratios ? 11 : 5) && f.options.every((o) => (o.label === String(o.value) ? nameOf(o.value) : o.label).length < 13))
      return (
        <fieldset className="setting">
          <legend>{f.label}</legend>
          <div className="chips">
            {f.options.map((o) => (
              <button key={String(o.value)} type="button" className={cx('chip', o.value === value && 'on')} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
                {ratios && <RatioIcon value={String(o.value)} />}
                {nameOf(o.value)}
              </button>
            ))}
          </div>
        </fieldset>
      )
    return (
      <label className="setting">
        <span>{f.label}</span>
        <select value={String(value ?? '')} onChange={(e) => onChange(f.options!.find((o) => String(o.value) === e.target.value)?.value)}>
          {value === undefined && <option value="">Default</option>}
          {f.options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label === String(o.value) ? nameOf(o.value) : o.label}
            </option>
          ))}
        </select>
      </label>
    )
  }
  if (f.type === 'number' || f.type === 'integer') {
    if (f.min !== undefined && f.max !== undefined && f.max - f.min <= 1000) {
      const now = Number(value ?? f.min)
      return (
        <label className="setting">
          <span>
            {f.label} <b>{value === undefined ? 'Default' : now}</b>
          </span>
          <input type="range" min={f.min} max={f.max} step={f.step} value={now} onChange={(e) => onChange(Number(e.target.value))} />
        </label>
      )
    }
    return (
      <label className="setting">
        <span>{f.label}</span>
        <input type="number" value={value === undefined ? '' : String(value)} placeholder="Default" step={f.step} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
      </label>
    )
  }
  return (
    <label className="setting">
      <span>{f.label}</span>
      <input type="text" value={String(value ?? '')} placeholder="Optional" onChange={(e) => onChange(e.target.value || undefined)} />
    </label>
  )
}

export function Settings({ model, kieModel, params, onChange }: { model: ModelDef; kieModel: string; params: Params; onChange: (name: string, value: unknown) => void }) {
  const schema = useSchema(kieModel)
  const [more, setMore] = useState(false)
  if (schema.isLoading) return <p className="muted small">Loading settings from Kie ...</p>
  if (schema.isError) return <p className="muted small">The settings could not be loaded ({(schema.error as Error).message}). The defaults are used.</p>
  const hidden = new Set([...(model.hide ?? []), ...Object.keys(model.fixed ?? {}), ...Object.keys(model.refFixed ?? {}), model.refField])
  const fields = (schema.data ?? []).filter((f) => !hidden.has(f.name))
  const main = fields.filter((f) => MAIN.includes(f.name)).sort((a, b) => MAIN.indexOf(a.name) - MAIN.indexOf(b.name))
  const rest = fields.filter((f) => !MAIN.includes(f.name))
  const show = (f: Field) => <Control key={f.name} field={f} value={params[f.name] ?? f.defaultValue} onChange={(v) => onChange(f.name, v)} />
  return (
    <div className="settings">
      {main.map(show)}
      {rest.length > 0 && (
        <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>
          <ChevronDown className={cx(more && 'flip')} /> {more ? 'Fewer settings' : `${rest.length} more ${rest.length === 1 ? 'setting' : 'settings'}`}
        </button>
      )}
      {more && rest.map(show)}
    </div>
  )
}
