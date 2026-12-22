// Draws the sample pictures and clips of the demo again. You do not need this to run the app.
// Usage: npm install --no-save playwright-core && node demo/art/render.mjs [name ...]
// Needs Google Chrome and ffmpeg.

import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { chromium } from 'playwright-core'

const root = join(import.meta.dirname, '../..')
const samples = join(root, 'demo/samples')
const tmp = join(import.meta.dirname, 'out')

const PICTURES = {
  sea: { w: 1600, h: 900, aa: 3 },
  silk: { w: 1500, h: 1000, aa: 3 },
  glass: { w: 1200, h: 1200, aa: 4 },
  vases: { w: 1200, h: 1500, aa: 2 },
  'vases-blue': { shader: 'vases', variant: 1, w: 1200, h: 1500, aa: 2 },
  dunes: { w: 1000, h: 1778, aa: 2 },
  arches: { w: 1200, h: 1500, aa: 3 },
  paper: { w: 1600, h: 1200 },
  poster: { w: 1200, h: 1800 },
  town: { w: 1400, h: 1400 },
  citrus: { w: 1200, h: 1200 },
  dahlia: { w: 1200, h: 1500 },
}
const CLIPS = { sea: { w: 1280, h: 720, crf: 31 }, silk: { w: 1080, h: 1080 }, glass: { w: 1280, h: 720 } }
const [FPS, SECONDS] = [24, 5]

const server = createServer((req, res) => {
  try {
    const file = join(root, normalize(new URL(req.url, 'http://x').pathname))
    const type = { '.html': 'text/html', '.js': 'text/javascript' }[extname(file)] ?? 'application/octet-stream'
    const data = readFileSync(file)
    res.writeHead(200, { 'content-type': type }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error(e.message))
await page.goto(`http://127.0.0.1:${server.address().port}/demo/art/art.html`)
await page.waitForFunction('window.ready')
const shot = async (opts) => Buffer.from((await page.evaluate((o) => window.render(o), opts)).split(',')[1], 'base64')

mkdirSync(samples, { recursive: true })
const only = process.argv.slice(2)
const wanted = (n) => !only.length || only.includes(n)
for (const [name, { shader, ...o }] of Object.entries(PICTURES)) {
  if (!wanted(name)) continue
  writeFileSync(join(samples, `${name}.webp`), await shot({ name: shader ?? name, ...o, type: 'image/webp', quality: 0.86 }))
  console.log(name)
}
for (const [name, o] of Object.entries(CLIPS)) {
  if (!wanted(`${name}.mp4`)) continue
  mkdirSync(tmp, { recursive: true })
  for (let i = 0; i < FPS * SECONDS; i++) writeFileSync(join(tmp, `${String(i).padStart(4, '0')}.jpg`), await shot({ name, ...o, aa: 2, time: i / (FPS * SECONDS), type: 'image/jpeg', quality: 0.95 }))
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', FPS, '-i', join(tmp, '%04d.jpg'), '-c:v', 'libx264', '-crf', o.crf ?? 24, '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', -1, join(samples, `${name}.mp4`)], { stdio: 'inherit' })
  rmSync(tmp, { recursive: true })
  console.log(`${name}.mp4`)
}
await browser.close()
server.close()
