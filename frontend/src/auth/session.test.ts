import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AUTH_URL, fakeApi, json, tokenReply, type Call } from '../test/fakeApi'
import { startSession, testSession } from '../test/renderApp'
import {
  getAuthState,
  MESSAGES,
  refresh,
  resetSessionState,
  SESSION_KEY,
  signIn,
  signOut,
  subscribe,
  type Session,
} from './session'

const stored = () => JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Session | null
const tokenCalls = (calls: Call[], grant: string) =>
  calls.filter((c) => c.path === '/auth/v1/token' && c.query === `grant_type=${grant}`)

beforeEach(() => startSession(null))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('signing in', () => {
  it('stores the session and sends the publishable key', async () => {
    const { calls } = fakeApi()
    await signIn(' sam@example.com ', 'pw')
    expect(stored()?.access_token).toBe('fresh-access-token')
    expect(getAuthState().session?.user.email).toBe('sam@example.com')
    const call = tokenCalls(calls, 'password')[0]
    expect(call.body).toEqual({ email: 'sam@example.com', password: 'pw' })
    expect(call.headers.apikey).toBe('test-publishable-key')
  })

  it('says when the email or password is wrong', async () => {
    fakeApi({ 'POST /auth/v1/token': json({ error_code: 'invalid_credentials' }, 400) })
    await expect(signIn('sam@example.com', 'nope')).rejects.toThrow(MESSAGES.wrong)
    expect(stored()).toBeNull()
  })

  it('says when the sign-in service can’t be reached', async () => {
    fakeApi()
    const fakeFetch = vi.mocked(fetch)
    const answer = fakeFetch.getMockImplementation()!
    fakeFetch.mockImplementation(async (input, init) => {
      if (String(input).startsWith(AUTH_URL)) throw new TypeError('Failed to fetch')
      return answer(input, init)
    })
    await expect(signIn('sam@example.com', 'pw')).rejects.toThrow(MESSAGES.unreachable)
  })

  it('says when sign-in isn’t set up', async () => {
    fakeApi({ 'GET /auth-config': { supabase_url: null, publishable_key: null } })
    await expect(signIn('sam@example.com', 'pw')).rejects.toThrow(MESSAGES.notSetUp)
  })
})

describe('keeping the session fresh', () => {
  it('refreshes a minute before the token expires', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    startSession(testSession({ expires_at: Math.floor(Date.now() / 1000) + 90 }))
    const { calls } = fakeApi()
    await vi.advanceTimersByTimeAsync(29_000)
    expect(tokenCalls(calls, 'refresh_token')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(tokenCalls(calls, 'refresh_token')[0].body).toEqual({
      refresh_token: 'test-refresh-token',
    })
    expect(stored()?.access_token).toBe('fresh-access-token')
  })

  it('refreshes one at a time', async () => {
    startSession(testSession())
    const { calls } = fakeApi()
    const [a, b] = await Promise.all([refresh(), refresh()])
    expect(a).toBe(b)
    expect(tokenCalls(calls, 'refresh_token')).toHaveLength(1)
  })

  it('takes a newer session another tab stored instead of refreshing', async () => {
    startSession(testSession())
    const { calls } = fakeApi()
    const newer = testSession({ access_token: 'other-tab-token', refresh_token: 'other-tab' })
    localStorage.setItem(SESSION_KEY, JSON.stringify(newer))
    expect((await refresh())?.access_token).toBe('other-tab-token')
    expect(tokenCalls(calls, 'refresh_token')).toHaveLength(0)
  })

  it('ends the session when the refresh is refused', async () => {
    startSession(testSession())
    fakeApi({ 'POST /auth/v1/token': json({ error_code: 'refresh_token_not_found' }, 400) })
    expect(await refresh()).toBeNull()
    expect(getAuthState()).toEqual({ session: null, ended: true })
    expect(stored()).toBeNull()
  })
})

describe('signing out', () => {
  it('forgets the session and tells Supabase', async () => {
    startSession(testSession())
    const { calls } = fakeApi()
    await signOut()
    expect(stored()).toBeNull()
    expect(getAuthState()).toEqual({ session: null, ended: false })
    const logout = calls.find((c) => c.path === '/auth/v1/logout')
    expect(logout?.headers.Authorization).toBe('Bearer test-access-token')
  })

  it('still signs out here when Supabase can’t be reached', async () => {
    startSession(testSession())
    fakeApi({ 'GET /auth-config': json({}, 500) })
    await signOut()
    expect(getAuthState().session).toBeNull()
  })
})

describe('other tabs', () => {
  it('follow a sign-in or sign-out through the storage event', () => {
    const listener = vi.fn()
    const unsubscribe = subscribe(listener)
    const session = testSession()
    const value = JSON.stringify(session)
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY, newValue: value }))
    expect(getAuthState().session).toEqual(session)
    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY, newValue: null }))
    expect(getAuthState()).toEqual({ session: null, ended: false })
    window.dispatchEvent(new StorageEvent('storage', { key: 'accountable.theme', newValue: 'x' }))
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })
})

describe('a stored session', () => {
  it('counts as signed out when it is broken', () => {
    for (const broken of ['{not json', JSON.stringify({ access_token: 1 })]) {
      localStorage.setItem(SESSION_KEY, broken)
      resetSessionState()
      expect(getAuthState().session).toBeNull()
    }
  })

  it('takes its expiry from expires_in when Supabase leaves out expires_at', async () => {
    fakeApi({ 'POST /auth/v1/token': { ...tokenReply('x'), expires_at: undefined } })
    const session = await signIn('sam@example.com', 'pw')
    expect(session.expires_at).toBeGreaterThan(Date.now() / 1000 + 3000)
  })
})
