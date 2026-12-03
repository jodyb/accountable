import { act, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NAV } from '../app/nav'
import { fakeApi } from '../test/fakeApi'
import { pageTitle, renderApp, testSession } from '../test/renderApp'
import { SESSION_KEY, signOut } from './session'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const signInHeading = () => screen.findByRole('heading', { level: 1, name: 'Sign in' })

describe('Signed-in guard', () => {
  it.each([...NAV.map((n) => n.path), '/deals/10'])(
    'shows the sign-in screen at %s when signed out',
    async (path) => {
      const { calls } = fakeApi()
      renderApp(path, { signedIn: false })
      expect(await signInHeading()).toBeInTheDocument()
      expect(calls.filter((c) => !c.path.startsWith('/auth'))).toEqual([])
    },
  )

  it('opens the page that was asked for after signing in', async () => {
    fakeApi()
    const { user } = renderApp('/organizations/1', { signedIn: false })
    await user.click(screen.getByLabelText('Email'))
    await user.paste('sam@example.com')
    await user.click(screen.getByLabelText('Password'))
    await user.paste('pw')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await pageTitle('Atlas Engineering')).toBeInTheDocument()
  })

  it('drops every cached view when signing out', async () => {
    fakeApi()
    const { queryClient } = renderApp('/organizations')
    expect(await pageTitle('Organizations')).toBeInTheDocument()
    expect(queryClient.getQueryCache().getAll().length).toBeGreaterThan(0)
    await act(() => signOut())
    expect(await signInHeading()).toBeInTheDocument()
    expect(queryClient.getQueryCache().getAll()).toEqual([])
  })

  it('loads everything again when another tab signs in as someone else', async () => {
    const { calls } = fakeApi()
    renderApp('/organizations')
    expect(await pageTitle('Organizations')).toBeInTheDocument()
    const alex = testSession({
      access_token: 'alex-token',
      user: { id: 'a1e40000-0000-4000-8000-000000000002', email: 'alex@example.com' },
    })
    act(() => {
      const newValue = JSON.stringify(alex)
      window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY, newValue }))
    })
    await waitFor(() => expect(calls.at(-1)?.headers.Authorization).toBe('Bearer alex-token'))
    expect(await pageTitle('Organizations')).toBeInTheDocument()
  })
})
