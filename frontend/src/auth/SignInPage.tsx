// The sign-in screen (R38, D10). Email and password only: no sign-up or password reset.
import { CircleAlert } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthProvider'
import { MESSAGES, SignInError } from './session'
import './signin.css'

export function SignInPage() {
  const { signIn, endedMessage } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const message = error ?? endedMessage

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email, password)
      // Signed in: this screen goes away and the page that was asked for shows.
    } catch (e) {
      setError(e instanceof SignInError ? e.message : MESSAGES.unreachable)
      setBusy(false)
    }
  }

  return (
    <main className="signin">
      <form className="signin-panel" onSubmit={submit} aria-labelledby="signin-title">
        <div className="signin-brand">
          <span className="mark" aria-hidden>
            A
          </span>
          Accountable
        </div>
        <h1 id="signin-title">Sign in</h1>
        <div className="field">
          <label htmlFor="signin-email">Email</label>
          <input
            id="signin-email"
            className="in"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="signin-password">Password</label>
          <input
            id="signin-password"
            className="in"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="signin-message" role="alert">
          {message && (
            <>
              <CircleAlert size={16} strokeWidth={2} aria-hidden />
              {message}
            </>
          )}
        </div>
        <button className="btn signin-submit" type="submit" disabled={busy || !email || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="signin-foot">No account? Ask whoever runs Accountable to add you.</p>
      </form>
    </main>
  )
}
