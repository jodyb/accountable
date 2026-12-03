import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SESSION_KEY } from '../../auth/session'
import { fakeApi } from '../../test/fakeApi'
import { pageTitle, renderApp } from '../../test/renderApp'
import { MODE_KEY, resetChoice } from '../../theme/mode'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem(MODE_KEY)
  resetChoice()
  delete document.documentElement.dataset.theme
})

const button = () => screen.getByRole('button', { name: 'Sam Rivera' })
const menu = () => screen.findByRole('menu')

async function openMenu(user: ReturnType<typeof renderApp>['user']) {
  await pageTitle('Dashboard')
  await user.click(button())
  return menu()
}

describe('User menu', () => {
  it('shows the initials, named for the person', async () => {
    fakeApi()
    renderApp('/')
    await pageTitle('Dashboard')
    expect(button()).toHaveTextContent(/^SR$/)
    expect(button()).toHaveAttribute('aria-haspopup', 'menu')
  })

  it('opens with the name and email, the three theme choices and Sign out', async () => {
    fakeApi()
    const { user } = renderApp('/')
    const open = await openMenu(user)
    expect(within(open).getByText('Sam Rivera')).toBeInTheDocument()
    expect(within(open).getByText('sam@example.com')).toBeInTheDocument()
    expect(within(open).getByText('Theme')).toBeInTheDocument()
    const choices = within(open).getAllByRole('menuitemradio')
    expect(choices.map((c) => c.textContent)).toEqual(['Light', 'Dark', 'System'])
    // Nothing stored: System is the choice.
    expect(choices.map((c) => c.getAttribute('aria-checked'))).toEqual(['false', 'false', 'true'])
    expect(within(open).getByRole('menuitem', { name: 'Sign out' })).toBeInTheDocument()
    // The name and email can't be chosen.
    expect(within(open).getAllByRole('menuitem')).toHaveLength(1)
  })

  it('ticks a stored choice', async () => {
    localStorage.setItem(MODE_KEY, 'dark')
    resetChoice()
    fakeApi()
    const { user } = renderApp('/')
    const open = await openMenu(user)
    expect(within(open).getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
  })

  it('changes the theme at once, remembers it and closes', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await user.click(within(await openMenu(user)).getByRole('menuitemradio', { name: 'Dark' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(localStorage.getItem(MODE_KEY)).toBe('dark')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())

    await user.click(within(await openMenu(user)).getByRole('menuitemradio', { name: 'Light' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
  })

  it('signs out', async () => {
    const { calls } = fakeApi()
    const { user } = renderApp('/')
    await user.click(within(await openMenu(user)).getByRole('menuitem', { name: 'Sign out' }))
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument()
    expect(localStorage.getItem(SESSION_KEY)).toBeNull()
    await waitFor(() => expect(calls.some((c) => c.path === '/auth/v1/logout')).toBe(true))
  })

  it('works with the keyboard, and Escape closes it', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await pageTitle('Dashboard')
    button().focus()
    await user.keyboard('{Enter}')
    const open = await menu()
    expect(within(open).getByRole('menuitemradio', { name: 'Light' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(within(open).getByRole('menuitemradio', { name: 'Dark' })).toHaveFocus()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    expect(button()).toHaveFocus()

    await user.keyboard('{Enter}')
    await menu()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })
})
