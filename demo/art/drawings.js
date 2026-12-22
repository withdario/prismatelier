// The flat sample pictures, drawn with the canvas API. Written for this repo.

/** Small seeded random generator, so every run draws the same picture. */
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function grain(x, w, h, amount) {
  const d = x.getImageData(0, 0, w, h)
  const r = rng(7)
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (r() - 0.5) * amount
    d.data[i] += n
    d.data[i + 1] += n
    d.data[i + 2] += n
  }
  x.putImageData(d, 0, 0)
}

export const DRAWINGS = {
  // Layered paper hills with a moon and pines.
  paper(x, w, h) {
    const r = rng(11)
    const cols = ['#ffd9a8', '#ffb27d', '#ff7f6b', '#e94f6f', '#b1347a', '#6d2477', '#3a1a5e', '#1d1140']
    x.fillStyle = '#ffeccb'
    x.fillRect(0, 0, w, h)
    const shadow = (o, b, a = 0.34) => Object.assign(x, { shadowColor: `rgba(50,10,60,${a})`, shadowBlur: b, shadowOffsetY: o })
    for (const [rad, c] of [[0.31, '#ffe0b0'], [0.235, '#ffd08e'], [0.16, '#fffaf0']]) {
      shadow(6, 22, 0.2)
      x.fillStyle = c
      x.beginPath()
      x.arc(w * 0.64, h * 0.33, h * rad, 0, 7)
      x.fill()
    }
    const pine = (px, py, s, c) => {
      x.fillStyle = c
      for (let k = 0; k < 4; k++) {
        const y = py - s * (0.22 + k * 0.2)
        const half = s * (0.26 - k * 0.052)
        x.beginPath()
        x.moveTo(px - half, y + s * 0.12)
        x.quadraticCurveTo(px - half * 0.2, y, px, y - s * 0.26)
        x.quadraticCurveTo(px + half * 0.2, y, px + half, y + s * 0.12)
        x.closePath()
        x.fill()
      }
      x.fillRect(px - s * 0.018, py - s * 0.14, s * 0.036, s * 0.2)
    }
    cols.forEach((c, i) => {
      const base = h * (0.44 + i * 0.075)
      const amp = h * (0.15 - i * 0.01)
      const ph = r() * 9
      const f = (u) => base - amp * (0.55 * Math.sin(u * (2.3 + i * 0.37) + ph) + 0.3 * Math.sin(u * (5.1 + i * 0.6) + ph * 2) + (i < 4 ? 0.22 * Math.abs(Math.sin(u * 7.3 + ph)) : 0.1 * Math.sin(u * 11 + ph)))
      shadow(-7, 26)
      if (i > 3)
        for (let k = 0; k < 7 + i; k++) {
          const u = r()
          pine(u * w, f(u * 3.2) + h * 0.02, h * (0.07 + (i - 3) * 0.03) * (0.75 + r() * 0.5), c)
        }
      x.fillStyle = c
      x.beginPath()
      x.moveTo(-40, h + 40)
      for (let k = -2; k <= 202; k++) x.lineTo((k / 200) * w, f((k / 200) * 3.2))
      x.lineTo(w + 40, h + 40)
      x.fill()
    })
    shadow(3, 6, 0.25)
    x.strokeStyle = '#4a1b5c'
    x.lineWidth = h * 0.006
    x.lineCap = 'round'
    for (const [bx, by, s] of [[0.24, 0.2, 1], [0.3, 0.15, 0.7], [0.35, 0.235, 0.8]]) {
      const [cx, cy, q] = [bx * w, by * h, s * h * 0.03]
      x.beginPath()
      x.moveTo(cx - q, cy - q * 0.4)
      x.quadraticCurveTo(cx - q * 0.4, cy - q * 0.7, cx, cy)
      x.quadraticCurveTo(cx + q * 0.4, cy - q * 0.7, cx + q, cy - q * 0.4)
      x.stroke()
    }
    x.shadowColor = 'transparent'
    grain(x, w, h, 13)
  },

  // Two-colour print poster with lettering.
  poster(x, w, h) {
    x.fillStyle = '#fbf3e4'
    x.fillRect(0, 0, w, h)
    x.globalCompositeOperation = 'multiply'
    const [pink, blue] = ['#ff3d6e', '#2438c9']
    x.fillStyle = pink
    x.beginPath()
    x.arc(w * 0.5, h * 0.4, w * 0.35, 0, 7)
    x.fill()
    const wave = (y, k) => h * y + Math.sin(k * 9 + y * 21) * h * 0.011 * (1 + (y - 0.4) * 3)
    x.strokeStyle = blue
    for (let i = 0; i < 19; i++) {
      const y = 0.42 + i * 0.0165
      x.lineWidth = h * (0.0025 + i * 0.00052)
      x.beginPath()
      for (let k = 0; k <= 100; k++) x.lineTo(w * (0.08 + 0.84 * (k / 100)), wave(y, k / 100))
      x.stroke()
    }
    // Swimmer: head, body and a long reflection.
    x.fillStyle = blue
    x.beginPath()
    x.arc(w * 0.545, h * 0.377, w * 0.034, 0, 7)
    x.fill()
    x.beginPath()
    x.moveTo(w * 0.33, h * 0.424)
    x.quadraticCurveTo(w * 0.44, h * 0.366, w * 0.53, h * 0.41)
    x.quadraticCurveTo(w * 0.6, h * 0.36, w * 0.66, h * 0.318)
    x.quadraticCurveTo(w * 0.69, h * 0.303, w * 0.69, h * 0.327)
    x.quadraticCurveTo(w * 0.63, h * 0.39, w * 0.585, h * 0.424)
    x.closePath()
    x.fill()
    x.textAlign = 'left'
    x.font = `900 ${w * 0.188}px "Schibsted Grotesk Variable"`
    x.letterSpacing = `${-w * 0.008}px`
    x.fillText('NIGHT', w * 0.075, h * 0.155)
    x.fillStyle = pink
    x.fillText('SWIM', w * 0.075, h * 0.875)
    x.letterSpacing = '0px'
    x.fillStyle = blue
    x.font = `600 ${w * 0.034}px "Schibsted Grotesk Variable"`
    x.fillText('Open-air films at the lido', w * 0.082, h * 0.918)
    x.fillText('Every Friday in August', w * 0.082, h * 0.946)
    x.textAlign = 'right'
    x.fillText('9 pm', w * 0.925, h * 0.946)
    x.globalCompositeOperation = 'source-over'
    const r = rng(3)
    x.fillStyle = '#fbf3e4'
    for (let i = 0; i < 9000; i++) {
      x.globalAlpha = r() * 0.5
      const s = r() * w * 0.0016
      x.fillRect(r() * w, r() * h, s, s)
    }
    x.globalAlpha = 1
    grain(x, w, h, 26)
  },

  // Isometric town at dusk.
  town(x, w, h) {
    const r = rng(29)
    const g = x.createLinearGradient(0, 0, w * 0.4, h)
    g.addColorStop(0, '#2a1a6e')
    g.addColorStop(0.55, '#7a2a8c')
    g.addColorStop(1, '#ff6a5e')
    x.fillStyle = g
    x.fillRect(0, 0, w, h)
    const n = 9
    const s = w / 17.4
    const P = (a, b, z) => [w / 2 + (a - b) * s * 0.866, h * 0.27 + (a + b) * s * 0.5 - z * s]
    const poly = (pts, c) => {
      x.fillStyle = c
      x.beginPath()
      pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)))
      x.closePath()
      x.fill()
    }
    x.shadowColor = 'rgba(20,5,50,.55)'
    x.shadowBlur = 90
    x.shadowOffsetY = 50
    poly([P(-0.5, -0.5, -0.5), P(n + 0.5, -0.5, -0.5), P(n + 0.5, n + 0.5, -0.5), P(-0.5, n + 0.5, -0.5)], '#24124f')
    x.shadowColor = 'transparent'
    poly([P(-0.5, n + 0.5, 0), P(n + 0.5, n + 0.5, 0), P(n + 0.5, n + 0.5, -0.5), P(-0.5, n + 0.5, -0.5)], '#4a2170')
    poly([P(n + 0.5, -0.5, 0), P(n + 0.5, n + 0.5, 0), P(n + 0.5, n + 0.5, -0.5), P(n + 0.5, -0.5, -0.5)], '#2f165c')
    poly([P(-0.5, -0.5, 0), P(n + 0.5, -0.5, 0), P(n + 0.5, n + 0.5, 0), P(-0.5, n + 0.5, 0)], '#6b3a94')
    const block = (a, b, dx, dy, z0, z1, [top, left, right]) => {
      poly([P(a, b + dy, z1), P(a + dx, b + dy, z1), P(a + dx, b + dy, z0), P(a, b + dy, z0)], left)
      poly([P(a + dx, b, z1), P(a + dx, b + dy, z1), P(a + dx, b + dy, z0), P(a + dx, b, z0)], right)
      poly([P(a, b, z1), P(a + dx, b, z1), P(a + dx, b + dy, z1), P(a, b + dy, z1)], top)
    }
    const sets = [['#ffcf9e', '#ff8a6b', '#a83c78'], ['#ffb3a0', '#f2627a', '#83307c'], ['#ffe6bd', '#ffb067', '#c0486f'], ['#c9b3ff', '#8b66e8', '#48308f'], ['#ffa7bd', '#e2447f', '#742874']]
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        if (a % 3 === 2 || b % 3 === 2) {
          if ((a + b) % 2 === 0) block(a + 0.44, b + 0.44, 0.12, 0.12, 0, 0.35, ['#ffe08a', '#ffc44d', '#ff9d3c'])
          continue
        }
        const mid = 1 - Math.hypot(a - 4, b - 4) / 6.5
        const z = 0.6 + mid * 2.6 * (0.35 + r()) + r() * 0.5
        const c = sets[Math.floor(r() * sets.length)]
        if (r() < 0.12) {
          const [cx, cy] = P(a + 0.5, b + 0.5, 0.42)
          x.fillStyle = '#3c1d6b'
          x.beginPath()
          x.arc(cx, cy, s * 0.42, 0, 7)
          x.fill()
          x.fillStyle = '#5d35a0'
          x.beginPath()
          x.arc(cx - s * 0.1, cy - s * 0.12, s * 0.28, 0, 7)
          x.fill()
          continue
        }
        block(a + 0.08, b + 0.08, 0.84, 0.84, 0, z, c)
        const stepped = r() < 0.45
        if (stepped) block(a + 0.26, b + 0.26, 0.48, 0.48, z, z + 0.45, c)
        for (let k = 0; k < Math.floor(z / 0.34); k++)
          for (let j = 0; j < 3; j++) {
            const z0 = 0.16 + k * 0.34
            const u = 0.17 + j * 0.25
            const on = r() < 0.55
            poly([P(a + u, b + 0.92, z0 + 0.17), P(a + u + 0.14, b + 0.92, z0 + 0.17), P(a + u + 0.14, b + 0.92, z0), P(a + u, b + 0.92, z0)], on ? '#fff0a8' : 'rgba(70,20,90,.4)')
            const on2 = r() < 0.4
            poly([P(a + 0.92, b + u, z0 + 0.17), P(a + 0.92, b + u + 0.14, z0 + 0.17), P(a + 0.92, b + u + 0.14, z0), P(a + 0.92, b + u, z0)], on2 ? '#ffd66b' : 'rgba(40,10,70,.4)')
          }
      }
    grain(x, w, h, 9)
  },

  // Fruit slices in a loose pattern.
  citrus(x, w, h) {
    const r = rng(12)
    x.fillStyle = '#ff5a4e'
    x.fillRect(0, 0, w, h)
    const kinds = [['#ff9d1c', '#fff1d0', '#ffb238', '#ff8a00'], ['#ffd21f', '#fffbe0', '#ffe25a', '#ffc800'], ['#ff4f7b', '#ffe9e4', '#ff7d92', '#f5325f']]
    const slice = (cx, cy, R, a, [skin, pith, flesh, deep], half) => {
      x.save()
      x.translate(cx, cy)
      x.rotate(a)
      x.shadowColor = 'rgba(140,10,30,.38)'
      x.shadowBlur = R * 0.16
      x.shadowOffsetX = R * 0.1
      x.shadowOffsetY = R * 0.16
      const disc = (q, c) => {
        x.fillStyle = c
        x.beginPath()
        x.arc(0, 0, q, 0, half ? Math.PI : 7)
        x.closePath()
        x.fill()
        x.shadowColor = 'transparent'
      }
      disc(R, skin)
      disc(R * 0.92, pith)
      const n = 10
      for (let i = 0; i < (half ? n / 2 : n); i++) {
        const a0 = (i / n) * Math.PI * 2 + 0.045
        const a1 = ((i + 1) / n) * Math.PI * 2 - 0.045
        const m = (a0 + a1) / 2
        const g = x.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.84)
        g.addColorStop(0, flesh)
        g.addColorStop(1, deep)
        x.fillStyle = g
        x.strokeStyle = g
        x.lineJoin = 'round'
        x.lineWidth = R * 0.07
        x.beginPath()
        x.moveTo(Math.cos(m) * R * 0.17, Math.sin(m) * R * 0.17)
        x.arc(0, 0, R * 0.79, a0 + 0.05, a1 - 0.05)
        x.closePath()
        x.fill()
        x.stroke()
        x.strokeStyle = 'rgba(255,255,255,.4)'
        x.lineWidth = R * 0.013
        x.lineCap = 'round'
        for (let k = 0; k < 9; k++) {
          const t = a0 + 0.09 + r() * (a1 - a0 - 0.18)
          const q = R * (0.36 + r() * 0.3)
          x.beginPath()
          x.moveTo(Math.cos(t) * q, Math.sin(t) * q)
          x.lineTo(Math.cos(t) * (q + R * 0.1), Math.sin(t) * (q + R * 0.1))
          x.stroke()
        }
      }
      x.restore()
    }
    const leaf = (cx, cy, L, a) => {
      x.save()
      x.translate(cx, cy)
      x.rotate(a)
      x.shadowColor = 'rgba(140,10,30,.38)'
      x.shadowBlur = L * 0.1
      x.shadowOffsetY = L * 0.08
      x.fillStyle = '#4b1b6b'
      x.beginPath()
      x.moveTo(-L, 0)
      x.quadraticCurveTo(0, -L * 0.62, L, 0)
      x.quadraticCurveTo(0, L * 0.62, -L, 0)
      x.fill()
      x.shadowColor = 'transparent'
      x.strokeStyle = '#8a4fc0'
      x.lineWidth = L * 0.03
      x.beginPath()
      x.moveTo(-L * 0.9, 0)
      x.lineTo(L * 0.85, 0)
      for (let k = -2; k < 4; k++) {
        const u = k * L * 0.2
        const v = L * 0.24 * (1 - Math.abs(k) * 0.2)
        x.moveTo(u, 0)
        x.lineTo(u + L * 0.16, -v)
        x.moveTo(u, 0)
        x.lineTo(u + L * 0.16, v)
      }
      x.stroke()
      x.restore()
    }
    const c = w / 3.1
    for (let row = -1; row < 5; row++)
      for (let col = -1; col < 5; col++) {
        const cx = (col + (row % 2 ? 0.5 : 0)) * c + (r() - 0.5) * c * 0.1
        const cy = row * c * 0.87 + (r() - 0.5) * c * 0.1
        leaf(cx + c * 0.5, cy + c * 0.02, c * 0.17, r() * 6)
        slice(cx, cy, c * (0.33 + r() * 0.07), r() * 6, kinds[(row + col * 2 + 9) % 3], r() < 0.2)
      }
    grain(x, w, h, 10)
  },

  // One dahlia built from petals at the golden angle.
  dahlia(x, w, h) {
    const bg = x.createRadialGradient(w * 0.5, h * 0.42, w * 0.1, w * 0.5, h * 0.5, w * 0.95)
    bg.addColorStop(0, '#3b1259')
    bg.addColorStop(1, '#0e0620')
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
    const [cx, cy, R] = [w * 0.5, h * 0.47, w * 0.44]
    const N = 250
    for (let i = N; i > 0; i--) {
      const u = i / N
      const a = i * 2.399963
      const d = Math.pow(u, 0.62) * R * 0.66
      const L = R * (0.07 + 0.36 * Math.pow(u, 0.75))
      const W = L * (0.34 + 0.1 * (1 - u))
      x.save()
      x.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d)
      x.rotate(a)
      x.shadowColor = 'rgba(40,0,40,.55)'
      x.shadowBlur = L * 0.22
      const light = 0.5 + 0.5 * Math.cos(a + 2.2)
      const hue = 348 - u * 42 + light * 12
      const g = x.createLinearGradient(-L * 0.5, 0, L, 0)
      g.addColorStop(0, `hsl(${hue} 90% ${16 + (1 - u) * 14}%)`)
      g.addColorStop(0.6, `hsl(${hue + 6} 92% ${44 + light * 12}%)`)
      g.addColorStop(1, `hsl(${hue + 18} 100% ${66 + light * 14}%)`)
      x.fillStyle = g
      x.beginPath()
      x.moveTo(-L * 0.5, 0)
      x.bezierCurveTo(0, -W * 1.35, L * 0.75, -W, L, 0)
      x.bezierCurveTo(L * 0.75, W, 0, W * 1.35, -L * 0.5, 0)
      x.fill()
      x.shadowColor = 'transparent'
      x.strokeStyle = `hsl(${hue} 80% 30% / .35)`
      x.lineWidth = Math.max(1, L * 0.008)
      for (const k of [-0.45, 0, 0.45]) {
        x.beginPath()
        x.moveTo(-L * 0.2, 0)
        x.quadraticCurveTo(L * 0.3, k * W * 1.1, L * 0.88, k * W * 0.25)
        x.stroke()
      }
      x.restore()
    }
    const r = rng(17)
    for (let i = 0; i < 46; i++) {
      const [a, d, q] = [r() * 7, R * (0.25 + r() * 0.68), w * (0.003 + r() * 0.006)]
      const [px, py] = [cx + Math.cos(a) * d, cy + Math.sin(a) * d]
      const g = x.createRadialGradient(px - q * 0.3, py - q * 0.4, 0, px, py, q)
      g.addColorStop(0, 'rgba(255,255,255,.95)')
      g.addColorStop(0.35, 'rgba(255,220,235,.35)')
      g.addColorStop(1, 'rgba(120,0,60,.35)')
      x.fillStyle = g
      x.beginPath()
      x.arc(px, py, q, 0, 7)
      x.fill()
    }
    grain(x, w, h, 11)
  },
}
