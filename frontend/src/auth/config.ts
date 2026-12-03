// Where Supabase Auth is, from the backend, so the built frontend holds no settings (D10).
import type { AuthConfig } from '../lib/api'

export type AuthService = { url: string; key: string }

let loading: Promise<AuthService | null> | null = null

/** Loads /api/auth-config once. Null when the Supabase settings are missing. */
export function loadAuthService(): Promise<AuthService | null> {
  loading ??= fetchConfig().catch((error: unknown) => {
    loading = null // try again next time
    throw error
  })
  return loading
}

async function fetchConfig(): Promise<AuthService | null> {
  const response = await fetch('/api/auth-config')
  if (!response.ok) throw new Error(`auth-config failed (${response.status})`)
  const config = (await response.json()) as AuthConfig
  if (!config.supabase_url || !config.publishable_key) return null
  return { url: config.supabase_url.replace(/\/$/, ''), key: config.publishable_key }
}

/** For tests: forget the loaded settings. */
export function resetAuthService() {
  loading = null
}
