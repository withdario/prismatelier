// The mark of the app: white light enters a prism and leaves as five rays, one per kind of result.
// In the workbench the rays lead to the tabs; while something is running, light travels along its ray.

import type { Kind } from '@shared/models'
import { cx, KINDS } from '../lib/util'

const TOP = [200, 40]
const BASE_Y = 86

export function Beam({ active, running = [] }: { active: Kind | null; running?: Kind[] }) {
  return (
    <svg className="beam" viewBox="0 0 400 168" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="light-in" x1="0" x2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".9" />
        </linearGradient>
        <linearGradient id="face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".34" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".05" />
        </linearGradient>
        {KINDS.map((k) => (
          <linearGradient key={k} id={`ray-${k}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={`var(--${k})`} stopOpacity=".95" />
            <stop offset="1" stopColor={`var(--${k})`} stopOpacity=".12" />
          </linearGradient>
        ))}
      </defs>
      {KINDS.map((k, i) => {
        const from = 184 + i * 8
        const to = 40 + i * 80
        return (
          <g key={k} className={cx('ray', (active === k || active === null) && 'on', running.includes(k) && 'running')} style={{ color: `var(--${k})` }}>
            <path d={`M${from - 2} ${BASE_Y - 2} H${from + 3} L${to + 25} 168 H${to - 25} Z`} fill={`url(#ray-${k})`} />
            <path className="pulse" d={`M${from} ${BASE_Y} L${to} 168`} pathLength="100" stroke="currentColor" fill="none" />
          </g>
        )
      })}
      <path d="M0 58.5 L187 61 V65 L0 60 Z" fill="url(#light-in)" />
      <path d={`M${TOP[0]} ${TOP[1]} L228 ${BASE_Y} H172 Z`} fill="url(#face)" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
