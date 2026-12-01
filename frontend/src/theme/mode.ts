// Light or dark mode (C11, R35, R36). A display preference, so it lives in the browser,
// not the API. index.html applies the saved mode before the first paint with the same key.
import { useCallback, useState } from 'react'

export type Mode = 'light' | 'dark'

export const MODE_KEY = 'accountable.mode'

/** The saved mode; light when nothing is saved or storage is unavailable. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function saveMode(mode: Mode) {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Blocked storage (some private windows): the mode still applies, it just isn't remembered.
  }
}

export function applyMode(mode: Mode) {
  document.documentElement.dataset.theme = mode
}

export function useMode(): [Mode, (mode: Mode) => void] {
  const [mode, setState] = useState(readMode)
  const setMode = useCallback((next: Mode) => {
    applyMode(next)
    saveMode(next)
    setState(next)
  }, [])
  return [mode, setMode]
}
