import { cleanup, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'
import { MODE_KEY } from '../theme/mode'
import { NAV } from './nav'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

const modeSwitch = () => screen.getByRole('switch', { name: 'Dark mode' })
const theme = () => document.documentElement.dataset.theme

describe('Dark mode switch', () => {
  it('is in the sidebar on every section, off at first', () => {
    fakeApi()
    for (const { path } of NAV) {
      renderApp(path)
      const sidebar = screen.getByRole('complementary')
      expect(within(sidebar).getByRole('switch', { name: 'Dark mode' })).toHaveAttribute(
        'aria-checked',
        'false',
      )
      cleanup()
    }
  })

  it('turns dark mode on and off, and remembers the choice', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await user.click(modeSwitch())
    expect(modeSwitch()).toHaveAttribute('aria-checked', 'true')
    expect(theme()).toBe('dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')

    await user.click(modeSwitch())
    expect(modeSwitch()).toHaveAttribute('aria-checked', 'false')
    expect(theme()).toBe('light')
    expect(localStorage.getItem(MODE_KEY)).toBe('light')
  })

  it('starts on when dark mode was saved', () => {
    localStorage.setItem(MODE_KEY, 'dark')
    fakeApi()
    renderApp('/')
    expect(modeSwitch()).toHaveAttribute('aria-checked', 'true')
  })

  it('works from the keyboard with Space and Enter', async () => {
    fakeApi()
    const { user } = renderApp('/')
    modeSwitch().focus()
    await user.keyboard(' ')
    expect(theme()).toBe('dark')
    await user.keyboard('{Enter}')
    expect(theme()).toBe('light')
  })
})
