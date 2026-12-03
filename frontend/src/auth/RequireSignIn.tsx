// Signed out, every page shows the sign-in screen at the same address (R38).
import type { ReactNode } from 'react'
import { useAuth } from './AuthProvider'
import { SignInPage } from './SignInPage'

export function RequireSignIn({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  return session ? children : <SignInPage />
}
