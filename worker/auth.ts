// Who may use the app. It fails closed:
// - On your own computer (LOCAL=1, set by the npm scripts) requests to localhost need no login.
// - Everywhere else a password is required. Without one, or with a short one, every API call is refused.

import type { Context, Next } from 'hono'
import type { Session } from '../shared/api'
import { HttpError, type Env } from './env'

type C = Context<{ Bindings: Env }>

const COOKIE = 'prismatelier_session'
const MAX_AGE = 90 * 24 * 3600
export const MIN_PASSWORD = 12
const MAX_FAILURES = 8
const LOCK_MS = 15 * 60_000

const enc = new TextEncoder()

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
}

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

/** Constant-time comparison; both sides are hashed first, so the length does not leak either. */
async function same(a: string, b: string) {
  const [x, y] = await Promise.all([hmac('compare', a), hmac('compare', b)])
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}

/** Cookies are signed with a random secret from the database plus the password: a new password ends all sessions. */
async function sessionKey(env: Env) {
  const read = () => env.DB.prepare("SELECT value FROM settings WHERE key = 'session-secret'").first<{ value: string }>()
  let row = await read()
  if (!row) {
    await env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('session-secret', ?)").bind(hex(crypto.getRandomValues(new Uint8Array(32)))).run()
    row = await read()
  }
  return `${row!.value}:${env.APP_PASSWORD}`
}

const isLoopback = (url: string) => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)

const isOpenLocally = (c: C) => c.env.LOCAL === '1' && !c.env.APP_PASSWORD && isLoopback(c.req.url)

const hasPassword = (env: Env) => (env.APP_PASSWORD ?? '').length >= MIN_PASSWORD

async function hasSession(c: C) {
  const cookie = (c.req.header('cookie') ?? '').split(/;\s*/).find((p) => p.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const [exp, mac] = (cookie ?? '').split('.')
  if (!exp || !mac || !(Number(exp) > Date.now() / 1000)) return false
  return same(mac, hex(await hmac(await sessionKey(c.env), exp)))
}

export async function session(c: C): Promise<Session> {
  const local = isOpenLocally(c)
  const state = local ? 'open' : !hasPassword(c.env) ? 'setup' : (await hasSession(c)) ? 'open' : 'login'
  return { state, local, demo: c.env.DEMO === '1' }
}

const setCookie = (c: C, value: string, age: number) =>
  c.header('set-cookie', `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${new URL(c.req.url).protocol === 'https:' ? '; Secure' : ''}`)

export async function login(c: C) {
  if (!hasPassword(c.env)) throw new HttpError(`This server is closed until APP_PASSWORD is set (at least ${MIN_PASSWORD} characters).`, 503)
  const ip = c.req.header('cf-connecting-ip') ?? 'unknown'
  const now = Date.now()
  // Count first, compare second: parallel guesses cannot slip past the limit.
  const row = await c.env.DB.prepare(
    `INSERT INTO login_failures (ip, count, until) VALUES (?1, 1, ?2)
     ON CONFLICT (ip) DO UPDATE SET count = CASE WHEN until < ?3 THEN 1 ELSE count + 1 END, until = ?2 RETURNING count`,
  )
    .bind(ip, now + LOCK_MS, now)
    .first<{ count: number }>()
  if ((row?.count ?? 1) > MAX_FAILURES) throw new HttpError('Too many attempts. Please wait 15 minutes.', 429)
  const body = await c.req.json<{ password?: unknown }>().catch(() => ({ password: '' }))
  if (typeof body?.password !== 'string' || !(await same(body.password, c.env.APP_PASSWORD!))) throw new HttpError('That password is not right.', 401)
  await c.env.DB.prepare('DELETE FROM login_failures WHERE ip = ? OR until < ?').bind(ip, now).run()
  const exp = String(Math.floor(now / 1000) + MAX_AGE)
  setCookie(c, `${exp}.${hex(await hmac(await sessionKey(c.env), exp))}`, MAX_AGE)
  return c.json({ ok: true })
}

export function logout(c: C) {
  setCookie(c, '', 0)
  return c.json({ ok: true })
}

/** Refuses writes that another website sends through the user's browser. */
export async function sameOrigin(c: C, next: Next) {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('origin')
    const site = c.req.header('sec-fetch-site')
    if ((origin && origin !== new URL(c.req.url).origin) || (site && site !== 'same-origin' && site !== 'none')) throw new HttpError('Requests from other websites are not allowed.', 403)
  }
  return next()
}

const OPEN = new Set(['/api/session', '/api/login', '/api/logout'])

export async function guard(c: C, next: Next) {
  if (OPEN.has(new URL(c.req.url).pathname)) return next()
  const { state } = await session(c)
  if (state === 'setup') throw new HttpError(`This server is closed until APP_PASSWORD is set (at least ${MIN_PASSWORD} characters).`, 503)
  if (state === 'login') throw new HttpError('Please sign in.', 401)
  return next()
}
