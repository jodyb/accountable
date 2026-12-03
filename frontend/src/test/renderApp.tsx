// Render the whole app at a URL, with the real routes, query client, toasts and sign-in guard.
import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { AppRoutes, makeQueryClient } from '../app/App'
import { AuthProvider } from '../auth/AuthProvider'
import { resetAuthService } from '../auth/config'
import { RequireSignIn } from '../auth/RequireSignIn'
import { resetSessionState, SESSION_KEY, type Session } from '../auth/session'
import { ToastProvider } from '../ui/Toast'

/** A session that lasts an hour, for the test user Sam Rivera. */
export function testSession(overrides: Partial<Session> = {}): Session {
  return {
    access_token: 'test-access-token',
    refresh_token: 'test-refresh-token',
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: '5a3e0000-0000-4000-8000-000000000001',
      email: 'sam@example.com',
      user_metadata: { display_name: 'Sam Rivera' },
    },
    ...overrides,
  }
}

/** Start each test signed in (or out), with nothing left over from the last one. */
export function startSession(session: Session | null = testSession()) {
  localStorage.removeItem(SESSION_KEY)
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  resetAuthService()
  resetSessionState()
}

export function renderApp(path: string, { signedIn = true } = {}) {
  startSession(signedIn ? testSession() : null)
  const user = userEvent.setup()
  const queryClient = makeQueryClient()
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <RequireSignIn>
              <AppRoutes />
            </RequireSignIn>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  )
  return { user, queryClient }
}

/** The page's main heading, once it has loaded. */
export const pageTitle = (name: string) => screen.findByRole('heading', { level: 1, name })
