// The theme choice: light, dark or system (C11, R35, R36). A display preference, so it lives
// in the browser, not the API. index.html applies it before the first paint with the same key.
// One choice for the whole page, so the menu and the device listener always agree.
import { useSyncExternalStore } from 'react'

export type Mode = 'light' | 'dark'
export type ThemeChoice = Mode | 'system'

export const MODE_KEY = 'accountable.mode'
const DARK_QUERY = '(prefers-color-scheme: dark)'

/** The saved choice; System when nothing is saved or storage is unavailable. */
export function readChoice(): ThemeChoice {
  try {
    const stored = localStorage.getItem(MODE_KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'system'
  } catch {
    return 'system'
  }
}

function saveChoice(choice: ThemeChoice) {
  try {
    localStorage.setItem(MODE_KEY, choice)
  } catch {
    // Blocked storage (some private windows): the mode still applies, it just isn't remembered.
  }
}

function darkQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null
}

/** The mode a choice means right now: System follows the device's setting. */
export function resolve(choice: ThemeChoice): Mode {
  if (choice !== 'system') return choice
  return darkQuery()?.matches ? 'dark' : 'light'
}

export function applyMode(mode: Mode) {
  document.documentElement.dataset.theme = mode
}

let current: ThemeChoice = readChoice()
const listeners = new Set<() => void>()

export function getChoice(): ThemeChoice {
  return current
}

/** Apply, remember and announce a new choice. */
export function setChoice(choice: ThemeChoice) {
  current = choice
  applyMode(resolve(choice))
  saveChoice(choice)
  listeners.forEach((l) => l())
}

/** While the choice is System, follow the device's setting as it changes. Returns a stop. */
export function followDevice(): () => void {
  const query = darkQuery()
  if (!query) return () => {}
  const follow = () => {
    if (current === 'system') applyMode(resolve('system'))
  }
  query.addEventListener('change', follow)
  return () => query.removeEventListener('change', follow)
}

/** For tests: read the stored choice again, as a fresh page would. */
export function resetChoice() {
  current = readChoice()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  return [useSyncExternalStore(subscribe, getChoice), setChoice]
}
