// Synthesises the sample sounds of the demo: a short tune, rain, and a wordless "voice".
// Usage: node demo/art/audio.mjs   (needs ffmpeg)

import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const RATE = 44100
const out = join(import.meta.dirname, '../samples')
let seed = 1
const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1
const midi = (n) => 440 * 2 ** ((n - 69) / 12)

function save(name, left, right = left) {
  const peak = left.reduce((m, v, i) => Math.max(m, Math.abs(v), Math.abs(right[i])), 0)
  const pcm = Buffer.alloc(left.length * 8)
  for (let i = 0; i < left.length; i++) {
    const fade = Math.min(1, i / 2000, (left.length - i) / (RATE * 1.2))
    pcm.writeFloatLE((left[i] / peak) * 0.85 * fade, i * 8)
    pcm.writeFloatLE((right[i] / peak) * 0.85 * fade, i * 8 + 4)
  }
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', RATE, '-ac', 2, '-i', '-', '-b:a', '128k', '-map_metadata', -1, join(out, `${name}.mp3`)], { input: pcm })
  if (r.status) throw new Error(String(r.stderr))
  console.log(`${name}.mp3`)
}

/** Echo with some spread between the sides, instead of a real reverb. */
function space(l, r, time, amount) {
  const d = Math.round(time * RATE)
  for (let i = d; i < l.length; i++) {
    l[i] += r[i - d] * amount
    r[i] += l[Math.max(0, i - Math.round(d * 1.03))] * amount
  }
}

{
  // Tune: four chords, bass, plucks and a soft beat at 84 bpm.
  const beat = 60 / 84
  const chords = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66]]
  const n = Math.round(beat * 32 * RATE + RATE * 2)
  const [l, r] = [new Float32Array(n), new Float32Array(n)]
  const add = (at, len, fn, pan = 0) => {
    const s = Math.round(at * RATE)
    for (let i = 0; i < len * RATE && s + i < n; i++) {
      const v = fn(i / RATE)
      l[s + i] += v * (1 - pan)
      r[s + i] += v * (1 + pan)
    }
  }
  for (let bar = 0; bar < 8; bar++) {
    const c = chords[bar % 4]
    const t0 = bar * 4 * beat
    for (const [k, note] of c.entries()) {
      const f = midi(note)
      add(t0, 4 * beat + 0.8, (t) => {
        const env = Math.min(1, t / 0.7) * Math.min(1, Math.max(0, (4 * beat + 0.8 - t) / 0.8))
        let s = 0
        for (let h = 1; h < 7; h++) s += Math.sin(2 * Math.PI * f * h * t * (1 + (h % 2 ? 0.0009 : -0.0009))) / h ** 1.7
        return s * env * 0.05
      }, (k - 1.5) * 0.3)
    }
    add(t0, 2.6 * beat, (t) => Math.sin(2 * Math.PI * midi(c[0] - 12) * t) * Math.exp(-t * 1.1) * 0.24)
    add(t0 + 2.5 * beat, 1.4 * beat, (t) => Math.sin(2 * Math.PI * midi(c[0] - 12) * t) * Math.exp(-t * 2) * 0.18)
    if (bar > 0)
      for (const [k, step] of [0, 1.5, 2, 3, 3.5].entries()) {
        const f = midi(c[(k * 2 + bar) % 4] + 12)
        add(t0 + step * beat, 1.4, (t) => (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 9)) * Math.exp(-t * 4) * 0.13, k % 2 ? 0.45 : -0.45)
      }
    if (bar > 1)
      for (let b = 0; b < 4; b++) {
        if (b % 2 === 0) add(t0 + b * beat, 0.3, (t) => Math.sin(2 * Math.PI * (48 * t + 5 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 11) * 0.5)
        else add(t0 + b * beat, 0.2, (t) => rand() * Math.exp(-t * 26) * 0.1)
        add(t0 + (b + 0.54) * beat, 0.06, (t) => rand() * Math.exp(-t * 80) * 0.05, 0.3)
      }
  }
  space(l, r, beat * 0.75, 0.24)
  save('tune', l, r)
}

{
  // Rain on canvas: filtered noise plus single drops.
  const n = RATE * 9
  const [l, r] = [new Float32Array(n), new Float32Array(n)]
  for (const side of [l, r]) {
    let [a, b] = [0, 0]
    for (let i = 0; i < n; i++) {
      a += (rand() - a) * 0.22
      b += (a - b) * 0.012
      side[i] = (a - b) * (0.3 + 0.05 * Math.sin(i / RATE))
    }
  }
  for (let k = 0; k < 620; k++) {
    const at = Math.floor(((rand() + 1) / 2) * n)
    const f = 480 + (rand() + 1) * 900
    const g = 0.03 + (rand() + 1) ** 3 * 0.05
    const pan = rand() * 0.8
    for (let i = 0; i < 1800 && at + i < n; i++) {
      const v = Math.sin((2 * Math.PI * f * i) / RATE * (1 + i / 9000)) * Math.exp(-i / 260) * g
      l[at + i] += v * (1 - pan)
      r[at + i] += v * (1 + pan)
    }
  }
  save('rain', l, r)
}

{
  // Hummed syllables: a pulse through three vowel resonances. A stand-in for speech, without any real voice.
  const vowels = { a: [760, 1200, 2500], o: [480, 860, 2450], e: [430, 2000, 2650], i: [300, 2250, 3000], u: [330, 780, 2350] }
  const line = ['a', 'o', 'e', 'a', '-', 'i', 'a', 'o', 'u', 'e', 'a', '-', 'o', 'a', 'e', 'i', 'a']
  const len = 0.21
  const n = Math.round(line.length * len * RATE + RATE * 0.6)
  const s = new Float32Array(n)
  let phase = 0
  const z = [[0, 0], [0, 0], [0, 0]]
  const cur = [...vowels.a]
  for (let i = 0; i < n; i++) {
    const k = Math.floor(i / RATE / len)
    const v = vowels[line[k]]
    const u = (i / RATE / len) % 1
    if (v) v.forEach((f, j) => (cur[j] += (f - cur[j]) * 0.0016))
    phase += (126 + 16 * Math.sin(k * 1.9) - k * 0.9 + 3 * Math.sin((i / RATE) * 31)) / RATE
    const src = v ? ((1 - (phase % 1)) ** 3 - 0.25 + rand() * 0.02) * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.6 : 0
    z.forEach((m, j) => {
      const R = Math.exp((-Math.PI * (70 + j * 40)) / RATE)
      const y = src * (1 - R) * [1, 0.75, 0.4][j] * 4 + 2 * R * Math.cos((2 * Math.PI * cur[j]) / RATE) * m[0] - R * R * m[1]
      m[1] = m[0]
      m[0] = y
      s[i] += y
    })
  }
  save('voice', s)
}
