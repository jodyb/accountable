import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  followDevice,
  getChoice,
  MODE_KEY,
  readChoice,
  resetChoice,
  resolve,
  setChoice,
  useTheme,
} from './mode'

/** A device whose dark setting the test can flip, as matchMedia reports it. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    get matches() {
      return dark
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  )
  return {
    listening: () => listeners.size,
    set(next: boolean) {
      dark = next
      listeners.forEach((l) => l())
    },
  }
}

const theme = () => document.documentElement.dataset.theme

const storageThrows = () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
}

beforeEach(() => resetChoice())

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  resetChoice()
  delete document.documentElement.dataset.theme
})

describe('the stored choice', () => {
  it('is System when nothing is stored', () => {
    expect(readChoice()).toBe('system')
  })

  it.each(['light', 'dark', 'system'] as const)('reads back a stored %s', (choice) => {
    localStorage.setItem(MODE_KEY, choice)
    expect(readChoice()).toBe(choice)
  })

  it('is System for an unknown stored value', () => {
    localStorage.setItem(MODE_KEY, 'sepia')
    expect(readChoice()).toBe('system')
  })

  it('is System, and choosing still works, when storage throws', () => {
    storageThrows()
    expect(readChoice()).toBe('system')
    expect(() => setChoice('dark')).not.toThrow()
    expect(theme()).toBe('dark')
  })
})

describe('resolve', () => {
  it('keeps light and dark as they are, whatever the device says', () => {
    fakeDevice(true)
    expect(resolve('light')).toBe('light')
    fakeDevice(false)
    expect(resolve('dark')).toBe('dark')
  })

  it('takes System from the device', () => {
    fakeDevice(true)
    expect(resolve('system')).toBe('dark')
    fakeDevice(false)
    expect(resolve('system')).toBe('light')
  })

  it('is light for System when the browser has no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(resolve('system')).toBe('light')
    expect(followDevice()).toBeTypeOf('function')
  })
})

describe('setChoice', () => {
  it('applies the mode to <html> and saves the choice', () => {
    fakeDevice(true)
    setChoice('light')
    expect(theme()).toBe('light')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')
    setChoice('system')
    expect(theme()).toBe('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('system')
    expect(getChoice()).toBe('system')
  })
})

describe('followDevice', () => {
  it('follows a change of the device setting while the choice is System', () => {
    const device = fakeDevice(false)
    const stop = followDevice()
    device.set(true)
    expect(theme()).toBe('dark')
    device.set(false)
    expect(theme()).toBe('light')
    stop()
    expect(device.listening()).toBe(0)
  })

  it('stops following once a fixed mode is chosen', () => {
    const device = fakeDevice(false)
    const stop = followDevice()
    setChoice('light')
    device.set(true)
    expect(theme()).toBe('light')
    setChoice('system')
    expect(theme()).toBe('dark')
    stop()
  })
})

describe('useTheme', () => {
  it('starts from the stored choice and updates every user of it', () => {
    fakeDevice(false)
    localStorage.setItem(MODE_KEY, 'dark')
    resetChoice()
    const a = renderHook(() => useTheme())
    const b = renderHook(() => useTheme())
    expect(a.result.current[0]).toBe('dark')

    act(() => a.result.current[1]('system'))
    expect(a.result.current[0]).toBe('system')
    expect(b.result.current[0]).toBe('system')
    expect(theme()).toBe('light')
  })
})
