// npm start      runs Prismatelier on this computer with your Kie.ai key.
// npm run demo   runs it with a fake Kie server and sample results; no key, no cost.
// PORT=5000 npm start   uses another port.

import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const demo = process.argv.includes('--demo')
const port = Number(process.env.PORT) || 4870
const app = `http://127.0.0.1:${port}`
const data = join(root, '.wrangler', demo ? 'demo' : 'library')
const wrangler = join(root, 'node_modules/wrangler/bin/wrangler.js')
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_CF_FETCH_ENABLED: 'false', WRANGLER_HIDE_BANNER: 'true', WRANGLER_LOG_PATH: join(root, '.wrangler/logs'), CI: '1' }

const stop = (message) => {
  console.error(`\n${message}\n`)
  process.exit(1)
}

if (!existsSync(wrangler)) stop('Please run "npm install" first.')
if (!demo) {
  const vars = existsSync(join(root, '.dev.vars')) ? readFileSync(join(root, '.dev.vars'), 'utf8') : ''
  if (!/^\s*KIE_API_KEY\s*=\s*["']?[^\s"']+/m.test(vars)) stop('KIE_API_KEY is missing.\nCopy .dev.vars.example to .dev.vars and put your key from https://kie.ai/api-key in it.\nTo look around without a key, run "npm run demo".')
}
await new Promise((ok) => {
  const probe = createServer().once('error', () => stop(`Port ${port} is in use. Choose another one: PORT=4880 npm ${demo ? 'run demo' : 'start'}`))
  probe.listen(port, '127.0.0.1', () => probe.close(ok))
})

const run = (what, args) => {
  const r = spawnSync(process.execPath, args, { cwd: root, env, encoding: 'utf8' })
  if (r.status !== 0) stop(`${what} failed:\n${r.stdout}${r.stderr}`)
}
console.log('Building the app ...')
run('The build', [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--logLevel', 'warn'])
run('Preparing the database', [wrangler, 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', data])

const args = [wrangler, 'dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--persist-to', data, '--var', 'LOCAL:1', '--show-interactive-dev-session=false', '--log-level', 'error']
let kie
if (demo) {
  const { startFakeKie } = await import('../demo/fake-kie.mjs')
  kie = await startFakeKie({ speed: Number(process.env.DEMO_SPEED) || 1 })
  // An own settings file keeps the demo away from your .dev.vars and its key.
  mkdirSync(data, { recursive: true })
  writeFileSync(join(data, 'demo.env'), `KIE_API_KEY=demo\nDEMO=1\nKIE_API_BASE=${kie.base}\nKIE_UPLOAD_BASE=${kie.base}\n`)
  args.push('--env-file', join(data, 'demo.env'))
}
const child = spawn(process.execPath, args, { cwd: root, env, stdio: ['ignore', 'inherit', 'inherit'] })
child.on('exit', (code) => {
  kie?.close()
  process.exit(code ?? 0)
})
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill('SIGTERM'))

for (let i = 0; ; i++) {
  if (await fetch(`${app}/api/session`).then((r) => r.ok, () => false)) break
  if (i > 120) stop('The server did not start.')
  await new Promise((r) => setTimeout(r, 250))
}
if (demo) {
  console.log('Filling the sample library ...')
  await (await import('../demo/fake-kie.mjs')).seed(app).catch((e) => console.error('The sample library is incomplete:', e.message))
}
console.log(`\nPrismatelier is ready: ${app}\nOnly this computer can open it. Stop with Ctrl+C.\n`)

// Cloudflare calls the Worker every five minutes; on this computer we do it, so results arrive with the tab closed.
setInterval(() => fetch(`${app}/cdn-cgi/local/scheduled`).catch(() => {}), 5 * 60_000).unref()
