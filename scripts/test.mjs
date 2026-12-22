// npm test: checks the running app without a key and without costs, against the fake Kie server.
// 1. the server stays closed without a password, 2. login, 3. create, store and delete results.

import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startFakeKie } from '../demo/fake-kie.mjs'

const root = join(import.meta.dirname, '..')
const wrangler = join(root, 'node_modules/wrangler/bin/wrangler.js')
const tmp = mkdtempSync(join(tmpdir(), 'prismatelier-'))
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_CF_FETCH_ENABLED: 'false', WRANGLER_HIDE_BANNER: 'true', WRANGLER_LOG_PATH: join(tmp, 'logs') }
const kie = await startFakeKie({ speed: 10 })
let server
let address = ''

const freePort = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => ok(port))
    })
  })

for (const args of [['typescript/bin/tsc', '-b'], ['vite/bin/vite.js', 'build', '--logLevel', 'warn']]) {
  const built = spawnSync(process.execPath, [join(root, 'node_modules', args[0]), ...args.slice(1)], { cwd: root, encoding: 'utf8' })
  assert.equal(built.status, 0, built.stdout + built.stderr)
}
console.log('ok  types and build')

const migrated = spawnSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', tmp], { cwd: root, env, encoding: 'utf8' })
assert.equal(migrated.status, 0, migrated.stderr)

/** Starts the Worker with these settings and returns a small client for it. */
async function serve(vars) {
  if (server) await new Promise((ok) => server.once('exit', ok) && server.kill('SIGTERM'))
  const file = join(tmp, 'test.env')
  writeFileSync(file, Object.entries({ KIE_API_KEY: 'demo', KIE_API_BASE: kie.base, KIE_UPLOAD_BASE: kie.base, ...vars }).map(([k, v]) => `${k}=${v}\n`).join(''))
  const port = await freePort()
  server = spawn(process.execPath, [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', port, '--persist-to', tmp, '--env-file', file, '--show-interactive-dev-session=false', '--log-level', 'error'], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] })
  const base = `http://127.0.0.1:${port}`
  address = base
  const call = (path, { json, ...init } = {}) => fetch(base + path, { ...init, ...(json && { method: 'POST', body: JSON.stringify(json), headers: { 'content-type': 'application/json', ...init.headers } }) })
  for (let i = 0; i < 120; i++) {
    if (await call('/api/session').then((r) => r.ok, () => false)) return call
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('The server did not start')
}
const step = (name) => console.log(`ok  ${name}`)

try {
  let call = await serve({})
  assert.equal((await (await call('/api/session')).json()).state, 'setup')
  for (const path of ['/api/generations', '/api/credits', '/files/uploads/x.png']) assert.equal((await call(path)).status, 503)
  assert.equal((await call('/api/generations', { json: { modelId: 'z-image', prompt: 'x' } })).status, 503)
  assert.equal((await call('/api/login', { json: { password: '' } })).status, 503)
  step('closed without a password')

  call = await serve({ APP_PASSWORD: 'short' })
  assert.equal((await call('/api/login', { json: { password: 'short' } })).status, 503)
  step('closed with a short password')

  const password = 'correct horse battery'
  call = await serve({ APP_PASSWORD: password, LOCAL: '1' })
  assert.equal((await call('/api/generations')).status, 401)
  assert.equal((await call('/api/login', { json: { password: 'wrong password' } })).status, 401)
  const signedIn = await call('/api/login', { json: { password } })
  assert.equal(signedIn.status, 200)
  const cookie = signedIn.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly; SameSite=Strict/)
  const headers = { cookie: cookie.split(';')[0] }
  assert.equal((await call('/api/generations', { headers })).status, 200)
  assert.equal((await call('/api/generations', { headers: { cookie: `${headers.cookie}0` } })).status, 401)
  assert.equal((await call('/api/generations', { headers: { ...headers, origin: 'https://example.com' }, json: { modelId: 'z-image', prompt: 'x' } })).status, 403)
  const guesses = await Promise.all(Array.from({ length: 12 }, () => call('/api/login', { json: { password: 'guess' } })))
  assert.ok(guesses.filter((r) => r.status === 401).length <= 8 && guesses.some((r) => r.status === 429))
  step('password, signed cookie, foreign websites and guessing')

  call = await serve({ LOCAL: '1' })
  assert.equal((await (await call('/api/session')).json()).state, 'open')
  // Another host name that points to this computer must not open the app.
  const foreign = await new Promise((ok, no) => get(`${address}/api/generations`, { headers: { host: 'example.com' } }, (r) => ok(r.resume().statusCode)).on('error', no))
  assert.equal(foreign, 503)
  step('without a login only under localhost')

  const read = async (path, init) => {
    const r = await call(path, init)
    const body = await r.json()
    assert.equal(r.status, 200, body.error)
    return body
  }
  const wait = async (id) => {
    for (let i = 0; i < 40; i++) {
      const g = await read(`/api/generations/${id}`)
      if (g.status === 'done' || g.status === 'failed') return g
      await new Promise((r) => setTimeout(r, 500))
    }
    throw new Error('No result')
  }
  const [image] = await read('/api/generations', { json: { modelId: 'z-image', prompt: 'Calm sea', style: 'riso' } })
  const done = await wait(image.id)
  assert.equal(done.status, 'done')
  assert.equal(done.credits, 0.8)
  assert.equal(done.prompt, 'Calm sea')
  const file = await call(`/files/${done.outputs[0].key}`)
  assert.equal(file.headers.get('content-type'), 'image/webp')
  assert.match(file.headers.get('content-security-policy'), /sandbox/)
  assert.equal((await call(`/files/${done.outputs[0].key}`, { headers: { range: 'bytes=0-99' } })).status, 206)
  step('a picture is made and stored, with its cost')

  const ref = await read(`/api/generations/${image.id}/reference`, { method: 'POST' })
  const [video] = await read('/api/generations', { json: { modelId: 'seedance-2-mini', prompt: 'Slow waves', refIds: [ref.id] } })
  assert.equal((await wait(video.id)).outputs[0].type, 'video')
  step('a picture becomes a video')

  assert.equal((await call('/api/generations', { json: { modelId: 'upscale' } })).status, 400)
  const [refused] = await read('/api/generations', { json: { modelId: 'z-image', prompt: 'please fail' } })
  assert.equal(refused.status, 'failed')
  const spent = (await read('/api/credits')).spent
  await read(`/api/generations/${video.id}`, { method: 'DELETE' })
  assert.equal((await call(`/api/generations/${video.id}`)).status, 404)
  assert.equal((await read('/api/credits')).spent, spent)
  assert.equal((await read('/api/generations?q=calm')).items.length, 1)
  step('errors, deleting, spent total and search')
  console.log('\nAll checks passed.')
} finally {
  server?.kill('SIGTERM')
  kie.close()
  await new Promise((r) => setTimeout(r, 500))
  rmSync(tmp, { recursive: true, force: true })
}
