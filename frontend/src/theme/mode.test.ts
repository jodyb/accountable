import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { applyMode, MODE_KEY, readMode, saveMode, useMode } from './mode'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

const storageThrows = () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
}

describe('mode', () => {
  it('is light when nothing is stored', () => {
    expect(readMode()).toBe('light')
  })

  it('reads back a stored dark mode', () => {
    localStorage.setItem(MODE_KEY, 'dark')
    expect(readMode()).toBe('dark')
  })

  it('falls back to light for an unknown stored value', () => {
    localStorage.setItem(MODE_KEY, 'sepia')
    expect(readMode()).toBe('light')
  })

  it('saves the choice under its key', () => {
    saveMode('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
  })

  it('applies the mode to <html>', () => {
    applyMode('dark')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    applyMode('light')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })

  it('stays light and does not crash when storage throws', () => {
    storageThrows()
    expect(readMode()).toBe('light')
    expect(() => saveMode('dark')).not.toThrow()
  })
})

describe('useMode', () => {
  it('starts from the stored mode and applies and saves a change', () => {
    localStorage.setItem(MODE_KEY, 'dark')
    const { result } = renderHook(() => useMode())
    expect(result.current[0]).toBe('dark')

    act(() => result.current[1]('light'))
    expect(result.current[0]).toBe('light')
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')
  })

  it('still switches when storage throws', () => {
    storageThrows()
    const { result } = renderHook(() => useMode())
    expect(result.current[0]).toBe('light')
    act(() => result.current[1]('dark'))
    expect(result.current[0]).toBe('dark')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})
