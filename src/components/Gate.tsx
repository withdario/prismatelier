// What people see before they may use the app: the login, or why the server is still closed.

import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { login } from '../lib/api'
import { Beam } from './Beam'

export function Gate({ setup }: { setup: boolean }) {
  const qc = useQueryClient()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(password)
      await qc.invalidateQueries()
    } catch (x) {
      setError((x as Error).message)
    }
    setBusy(false)
  }
  return (
    <main className="gate">
      <div className="gate-card">
        <Beam active={null} />
        <h1>Prismatelier</h1>
        {setup ? (
          <>
            <p>This server is closed because it has no password yet.</p>
            <p className="muted">
              Set one with at least 12 characters, then reload this page: <code>npx wrangler secret put APP_PASSWORD</code>
            </p>
          </>
        ) : (
          <form onSubmit={submit}>
            <label htmlFor="password">Password</label>
            <input id="password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="btn primary wide" disabled={!password || busy}>
              {busy ? 'One moment' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    </main>
  )
}
