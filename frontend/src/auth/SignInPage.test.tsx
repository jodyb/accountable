import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, json, tokenReply } from '../test/fakeApi'
import { pageTitle, renderApp } from '../test/renderApp'
import { MESSAGES } from './session'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

const email = () => screen.getByLabelText('Email')
const password = () => screen.getByLabelText('Password')
const button = () => screen.getByRole('button', { name: /Sign(ing)? in/ })

/** Pasted rather than typed: typing each key is too slow for a one-second test. */
async function fillIn(user: ReturnType<typeof renderApp>['user'], pw = 'pw') {
  await user.click(email())
  await user.paste('sam@example.com')
  await user.click(password())
  await user.paste(pw)
}

describe('Sign-in screen', () => {
  it('has the wordmark, the two fields, and no other way in', () => {
    fakeApi()
    renderApp('/', { signedIn: false })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByText('Accountable')).toBeInTheDocument()
    expect(email()).toHaveAttribute('type', 'email')
    expect(password()).toHaveAttribute('type', 'password')
    expect(
      screen.getByText('No account? Ask whoever runs Accountable to add you.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('keeps Sign in disabled until both fields are filled', async () => {
    fakeApi()
    const { user } = renderApp('/', { signedIn: false })
    expect(button()).toBeDisabled()
    await user.click(email())
    await user.paste('sam@example.com')
    expect(button()).toBeDisabled()
    await user.type(password(), 'pw')
    expect(button()).toBeEnabled()
  })

  it('reads "Signing in…" while it waits, then opens the page', async () => {
    let answer: (value: Response) => void = () => {}
    fakeApi({ 'POST /auth/v1/token': () => new Promise<Response>((r) => (answer = r)) })
    const { user } = renderApp('/deals', { signedIn: false })
    await fillIn(user)
    await user.click(button())
    expect(await screen.findByRole('button', { name: 'Signing in…' })).toBeDisabled()
    answer(json(tokenReply()))
    expect(await pageTitle('Deals')).toBeInTheDocument()
  })

  it.each([
    ['a wrong email or password', json({ error_code: 'invalid_credentials' }, 400), MESSAGES.wrong],
    ['the service failing', json({}, 503), MESSAGES.unreachable],
  ])('shows a message for %s', async (_case, reply, message) => {
    fakeApi({ 'POST /auth/v1/token': reply })
    const { user } = renderApp('/', { signedIn: false })
    await fillIn(user)
    await user.click(button())
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(button()).toHaveTextContent('Sign in')
  })

  it('says when sign-in isn’t set up', async () => {
    fakeApi({ 'GET /auth-config': { supabase_url: null, publishable_key: null } })
    const { user } = renderApp('/', { signedIn: false })
    await fillIn(user)
    await user.click(button())
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.notSetUp)
  })

  it('says the session ended when the API stops accepting it', async () => {
    fakeApi({
      'GET /dashboard': json({ detail: 'Sign in to continue.' }, 401),
      'POST /auth/v1/token': json({ error_code: 'refresh_token_not_found' }, 400),
    })
    renderApp('/')
    expect(await screen.findByRole('alert')).toHaveTextContent(MESSAGES.ended)
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })
})
