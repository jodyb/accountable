import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'
import { NAV } from './nav'

afterEach(() => vi.unstubAllGlobals())

describe('Layout', () => {
  it('has the top bar with the search box on every route', () => {
    fakeApi()
    for (const path of [...NAV.map((n) => n.path), '/deals/10', '/no-such-page']) {
      renderApp(path)
      expect(screen.getByRole('combobox', { name: 'Search' })).toBeInTheDocument()
      cleanup()
    }
  })

  it('has the user menu in the top bar, and no mode switch in the sidebar', async () => {
    fakeApi()
    renderApp('/')
    expect(screen.getByRole('button', { name: 'Sam Rivera' })).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(screen.queryByText('Dark mode')).not.toBeInTheDocument()
  })

  it('has no top bar on the sign-in screen', () => {
    fakeApi()
    renderApp('/', { signedIn: false })
    expect(screen.queryByRole('combobox', { name: 'Search' })).not.toBeInTheDocument()
  })
})
