// npm run deploy: puts Prismatelier on your own Cloudflare account.
// It refuses to go online before the database, the Kie key and a password are in place.

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const bin = (p) => join(root, 'node_modules', p)
const run = (args, quiet) => spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' })
const must = (r) => r.status === 0 || process.exit(r.status ?? 1)
const stop = (message) => {
  console.error(`\nNot deployed. ${message}\n`)
  process.exit(1)
}

if (readFileSync(join(root, 'wrangler.jsonc'), 'utf8').includes('YOUR_D1_DATABASE_ID')) stop('Run "npx wrangler d1 create prismatelier" and paste the id into wrangler.jsonc.')
const listed = run([bin('wrangler/bin/wrangler.js'), 'secret', 'list', '--format', 'json'], true)
const names = listed.status === 0 ? JSON.parse(listed.stdout.slice(listed.stdout.indexOf('['))).map((s) => s.name) : []
for (const name of ['APP_PASSWORD', 'KIE_API_KEY']) if (!names.includes(name)) stop(`The secret ${name} is missing. Run "npx wrangler secret put ${name}"${name === 'APP_PASSWORD' ? ' and choose at least 12 characters' : ''}.`)

must(run([bin('typescript/bin/tsc'), '-b']))
must(run([bin('vite/bin/vite.js'), 'build']))
must(run([bin('wrangler/bin/wrangler.js'), 'd1', 'migrations', 'apply', 'DB', '--remote']))
must(run([bin('wrangler/bin/wrangler.js'), 'deploy']))
