// The session for React. Signing out, or a session that ends, drops every cached view (R40).
import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import {
  getAuthState,
  MESSAGES,
  signIn,
  signOut,
  subscribe,
  type Session,
  type SessionUser,
} from './session'

type Auth = {
  session: Session | null
  user: SessionUser | null
  signIn: (email: string, password: string) => Promise<Session>
  signOut: () => Promise<void>
  /** Set when the session ended on its own, for the sign-in screen. */
  endedMessage: string | null
}

const AuthContext = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, getAuthState)
  const queryClient = useQueryClient()
  const userId = state.session?.user.id ?? null
  const previousUser = useRef(userId)

  useEffect(() => {
    const previous = previousUser.current
    previousUser.current = userId
    if (!previous || previous === userId) return
    // Signed out: drop everything. Another tab signed in as someone else: load it all again.
    if (userId) void queryClient.resetQueries()
    else queryClient.clear()
  }, [userId, queryClient])

  const auth = useMemo<Auth>(
    () => ({
      session: state.session,
      user: state.session?.user ?? null,
      signIn,
      signOut,
      endedMessage: state.ended ? MESSAGES.ended : null,
    }),
    [state],
  )
  return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth needs an AuthProvider')
  return auth
}
