import { useState, type FormEvent } from 'react'
import logo from '../assets/logo.png'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../lib/demo/config'
import { useDemoMode } from '../lib/demo/useDemoMode'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const demo = useDemoMode()

  function fillDemo() {
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASSWORD)
    setError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password, remember)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <img src={logo} alt="MadrasVeedu.com" className="login-logo" />
        <div className="login-tag">Admin Panel</div>
        <h1>Sign in to review listings</h1>
        {demo && (
          <div className="demo-login" role="note">
            <div className="demo-login-head">
              <strong>🎭 Demo mode</strong>
              <span>No backend connected — showing dummy data</span>
            </div>
            <dl>
              <div><dt>Email</dt><dd>{DEMO_EMAIL}</dd></div>
              <div><dt>Password</dt><dd>{DEMO_PASSWORD}</dd></div>
            </dl>
            <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={fillDemo}>Use demo login</button>
          </div>
        )}
        <label>
          Admin email
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="check">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this device
        </label>
        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted small center">
          {demo ? 'Changes in demo mode are not saved and reset when you reload.' : 'Only MadrasVeedu staff accounts can sign in here.'}
        </p>
      </form>
    </div>
  )
}
