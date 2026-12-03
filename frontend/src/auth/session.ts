// The sign-in session (R39, R40, D10): kept in localStorage, refreshed before it expires,
// and shared between tabs through the storage event. Talks to Supabase Auth's REST API
// with fetch and the publishable key; no Supabase library.
import { loadAuthService, type AuthService } from './config'

export const SESSION_KEY = 'accountable.session'
/** Refresh this long before the access token expires. */
export const REFRESH_EARLY_MS = 60_000

export const MESSAGES = {
  wrong: 'Email or password is wrong.',
  unreachable: "Couldn't reach the sign-in service. Check your connection and try again.",
  notSetUp:
    "Sign-in isn't set up. Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to .env, then restart.",
  ended: 'Your session has ended. Sign in again.',
} as const

export type SessionUser = {
  id: string
  email?: string | null
  user_metadata?: { display_name?: unknown } | null
}

export type Session = {
  access_token: string
  refresh_token: string
  /** Seconds since the epoch, as Supabase gives it. */
  expires_at: number
  user: SessionUser
}

export type AuthState = { session: Session | null; ended: boolean }

export class SignInError extends Error {}

// ---- Storage ----

function isSession(value: unknown): value is Session {
  const s = value as Session | null
  return (
    typeof s?.access_token === 'string' &&
    typeof s.refresh_token === 'string' &&
    typeof s.expires_at === 'number' &&
    typeof s.user?.id === 'string'
  )
}

function parse(text: string | null): Session | null {
  if (!text) return null
  try {
    const value: unknown = JSON.parse(text)
    return isSession(value) ? value : null
  } catch {
    return null
  }
}

function readStored(): Session | null {
  try {
    return parse(localStorage.getItem(SESSION_KEY))
  } catch {
    return null
  }
}

function store(session: Session | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // Blocked storage: the session lasts until the tab closes.
  }
}

// ---- State, for React (useSyncExternalStore) and the API client ----

let state: AuthState = { session: readStored(), ended: false }
const listeners = new Set<() => void>()
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let refreshing: Promise<Session | null> | null = null

export const getAuthState = () => state

function setState(next: AuthState) {
  state = next
  scheduleRefresh()
  for (const listener of listeners) listener()
}

function onStorage(event: StorageEvent) {
  if (event.key !== SESSION_KEY && event.key !== null) return
  // Another tab signed in, refreshed or signed out.
  setState({ session: parse(event.newValue ?? null), ended: false })
}

export function subscribe(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

function adopt(session: Session) {
  store(session)
  setState({ session, ended: false })
}

/** Forget the session. `ended` shows the "session has ended" message on the sign-in screen. */
export function endSession(ended = true) {
  store(null)
  if (state.session || state.ended !== ended) setState({ session: null, ended })
}

function scheduleRefresh() {
  clearTimeout(refreshTimer)
  const session = state.session
  if (!session) return
  const wait = Math.max(0, session.expires_at * 1000 - Date.now() - REFRESH_EARLY_MS)
  refreshTimer = setTimeout(() => void refresh(), wait)
}

/** For tests: read storage again and forget timers and refreshes in flight. */
export function resetSessionState() {
  clearTimeout(refreshTimer)
  refreshing = null
  state = { session: readStored(), ended: false }
  scheduleRefresh()
}

// ---- Talking to Supabase Auth ----

async function service(): Promise<AuthService> {
  let found: AuthService | null
  try {
    found = await loadAuthService()
  } catch {
    throw new SignInError(MESSAGES.unreachable)
  }
  if (!found) throw new SignInError(MESSAGES.notSetUp)
  return found
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const { url, key } = await service()
  try {
    return await fetch(`${url}/auth/v1${path}`, {
      method: 'POST',
      ...init,
      headers: { apikey: key, 'Content-Type': 'application/json', ...init.headers },
    })
  } catch {
    throw new SignInError(MESSAGES.unreachable)
  }
}

type TokenReply = Session & { expires_in?: number }

async function sessionFrom(response: Response): Promise<Session> {
  const reply = (await response.json()) as TokenReply
  const expires_at = reply.expires_at ?? Math.floor(Date.now() / 1000) + (reply.expires_in ?? 0)
  return {
    access_token: reply.access_token,
    refresh_token: reply.refresh_token,
    expires_at,
    user: reply.user,
  }
}

export async function signIn(email: string, password: string): Promise<Session> {
  const response = await call('/token?grant_type=password', {
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (response.status === 400 || response.status === 401) throw new SignInError(MESSAGES.wrong)
  if (!response.ok) throw new SignInError(MESSAGES.unreachable)
  const session = await sessionFrom(response)
  adopt(session)
  return session
}

/** A new access token, one refresh at a time. Null, and the session ended, if it fails. */
export function refresh(): Promise<Session | null> {
  refreshing ??= refreshOnce().finally(() => {
    refreshing = null
  })
  return refreshing
}

async function refreshOnce(): Promise<Session | null> {
  const current = state.session
  // Another tab may have refreshed already: Supabase rotates refresh tokens, and
  // using an old one again can end the session everywhere.
  const stored = readStored()
  if (stored && stored.access_token !== current?.access_token && !expiresSoon(stored)) {
    adopt(stored)
    return stored
  }
  const refreshToken = (stored ?? current)?.refresh_token
  if (!refreshToken) return null
  try {
    const response = await call('/token?grant_type=refresh_token', {
      body: JSON.stringify({ refresh_token: refreshToken }),
    })
    if (!response.ok) throw new SignInError(MESSAGES.ended)
    const session = await sessionFrom(response)
    adopt(session)
    return session
  } catch {
    endSession()
    return null
  }
}

export function expiresSoon(session: Session, now = Date.now()): boolean {
  return session.expires_at * 1000 - now < REFRESH_EARLY_MS
}

/** An access token for an API request, refreshed first if it's about to expire. */
export async function accessToken(): Promise<string | null> {
  const session = state.session
  if (!session) return null
  if (!expiresSoon(session)) return session.access_token
  return (await refresh())?.access_token ?? null
}

export async function signOut(): Promise<void> {
  const session = state.session
  endSession(false)
  if (!session) return
  try {
    await call('/logout', { headers: { Authorization: `Bearer ${session.access_token}` } })
  } catch {
    // Signed out here either way; the token expires on its own.
  }
}
