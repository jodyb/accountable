import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAuthState } from '../auth/session'
import { fakeApi, json } from '../test/fakeApi'
import { startSession, testSession } from '../test/renderApp'
import { api } from './api'

const refused = () => json({ detail: 'Sign in to continue.' }, 401)

beforeEach(() => startSession(testSession()))

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('API client', () => {
  it('sends the access token', async () => {
    const { calls } = fakeApi()
    await api.get('/organizations')
    expect(calls[0].headers.Authorization).toBe('Bearer test-access-token')
  })

  it('refreshes once after a 401 and tries again with the new token', async () => {
    let tries = 0
    const { calls } = fakeApi({
      'GET /organizations': () => (++tries === 1 ? refused() : []),
    })
    expect(await api.get('/organizations')).toEqual([])
    const sent = calls.filter((c) => c.path === '/organizations')
    expect(sent.map((c) => c.headers.Authorization)).toEqual([
      'Bearer test-access-token',
      'Bearer fresh-access-token',
    ])
  })

  it('ends the session when the new token is refused too', async () => {
    fakeApi({ 'GET /organizations': refused() })
    await expect(api.get('/organizations')).rejects.toMatchObject({ status: 401 })
    expect(getAuthState()).toEqual({ session: null, ended: true })
  })

  it('ends the session when the refresh fails', async () => {
    fakeApi({
      'GET /organizations': refused(),
      'POST /auth/v1/token': json({ error_code: 'refresh_token_not_found' }, 400),
    })
    await expect(api.get('/organizations')).rejects.toMatchObject({ status: 401 })
    expect(getAuthState().ended).toBe(true)
  })

  it('refreshes first when the token is about to expire', async () => {
    startSession(testSession({ expires_at: Math.floor(Date.now() / 1000) + 30 }))
    const { calls } = fakeApi()
    await api.get('/organizations')
    expect(calls.at(-1)?.headers.Authorization).toBe('Bearer fresh-access-token')
  })
})
