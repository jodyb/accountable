import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, serverError } from '../../test/fakeApi'
import { SEARCH_RESULTS } from '../../test/fixtures'
import { pageTitle, renderApp } from '../../test/renderApp'

afterEach(() => vi.unstubAllGlobals())

const box = () => screen.getByRole('combobox', { name: 'Search' })
const results = () => screen.findByRole('listbox', { name: 'Search results' })
const options = () => screen.getAllByRole('option')
const nothing = { organizations: [], contacts: [], deals: [] }

async function typeInBox(user: ReturnType<typeof renderApp>['user'], text: string) {
  await user.click(box())
  await user.keyboard(text)
}

describe('Search box', () => {
  it('waits for two characters', async () => {
    const { calls } = fakeApi()
    const { user } = renderApp('/')
    await pageTitle('Dashboard')
    expect(box()).toHaveAttribute('placeholder', 'Search organizations, contacts and deals')
    await typeInBox(user, 'a')
    await new Promise((r) => setTimeout(r, 300))
    expect(calls.some((c) => c.path === '/search')).toBe(false)
    expect(box()).toHaveAttribute('aria-expanded', 'false')
  })

  it('shows results grouped by kind, each with its line', async () => {
    const { calls } = fakeApi()
    const { user } = renderApp('/')
    await typeInBox(user, 'aT')
    const list = await results()
    expect(calls.find((c) => c.path === '/search')?.query).toBe('q=aT')
    const groups = within(list).getAllByRole('group')
    expect(groups.map((g) => g.firstChild?.textContent)).toEqual([
      'Organizations',
      'Contacts',
      'Deals',
    ])
    expect(within(groups[0]).getByRole('option')).toHaveTextContent('Atlas EngineeringEngineering')
    expect(within(groups[1]).getByRole('option')).toHaveTextContent(
      'Operations Director at Atlas Engineering',
    )
    expect(within(groups[2]).getByRole('option')).toHaveTextContent(
      'Atlas Engineering · Proposal · $48,500 USD',
    )
    const bold = within(groups[0]).getByText('At', { selector: 'b' })
    expect(bold.parentElement).toHaveTextContent('Atlas Engineering')
  })

  it('leaves out a group with no matches', async () => {
    fakeApi({ 'GET /search': { ...SEARCH_RESULTS, contacts: [] } })
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    const list = await results()
    expect(within(list).getAllByRole('group')).toHaveLength(2)
  })

  it('moves with the arrow keys, and Enter opens the record and clears the box', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    await results()
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(options()[1]).toHaveAttribute('aria-selected', 'true')
    expect(box()).toHaveAttribute('aria-activedescendant', options()[1].id)
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(options()[2]).toHaveAttribute('aria-selected', 'true') // wraps to the end
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(await pageTitle('Maya Okafor')).toBeInTheDocument()
    expect(box()).toHaveValue('')
    expect(box()).toHaveAttribute('aria-expanded', 'false')
  })

  it('opens a record on click', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    await results()
    await user.click(screen.getByRole('option', { name: /Route optimisation/ }))
    expect(await pageTitle('Route optimisation')).toBeInTheDocument()
  })

  it('closes on Escape and on a click elsewhere', async () => {
    fakeApi()
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    await results()
    await user.keyboard('{Escape}')
    expect(box()).toHaveAttribute('aria-expanded', 'false')
    await user.keyboard('l')
    await waitFor(() => expect(box()).toHaveAttribute('aria-expanded', 'true'))
    await user.click(screen.getByRole('heading', { level: 1 }))
    expect(box()).toHaveAttribute('aria-expanded', 'false')
  })

  it('takes the cursor on "/", but not while typing in another field', async () => {
    fakeApi()
    const { user } = renderApp('/organizations')
    await pageTitle('Organizations')
    await user.keyboard('/')
    expect(box()).toHaveFocus()
    expect(box()).toHaveValue('')
    const tableSearch = screen.getByPlaceholderText(/^Search organi[sz]ations$/i)
    await user.click(tableSearch)
    await user.keyboard('a/b')
    expect(tableSearch).toHaveFocus()
    expect(tableSearch).toHaveValue('a/b')
  })

  it('says when nothing matches', async () => {
    fakeApi({ 'GET /search': nothing })
    const { user } = renderApp('/')
    await typeInBox(user, 'zz')
    expect(await screen.findByText('No matches for “zz”.')).toBeInTheDocument()
  })

  it('says when the search fails', async () => {
    fakeApi({ 'GET /search': serverError() })
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    expect(await screen.findByText("Couldn't search. Try again.")).toBeInTheDocument()
  })

  it('keeps the previous results while the next ones load', async () => {
    let finish: (reply: unknown) => void = () => {}
    fakeApi({
      'GET /search': (_body: unknown, params: URLSearchParams) =>
        params.get('q') === 'at' ? SEARCH_RESULTS : new Promise((r) => (finish = r)),
    })
    const { user } = renderApp('/')
    await typeInBox(user, 'at')
    await results()
    await user.keyboard('l')
    await new Promise((r) => setTimeout(r, 300))
    expect(screen.getByRole('option', { name: /^Atlas Engineering/ })).toBeInTheDocument()
    finish(nothing)
    expect(await screen.findByText('No matches for “atl”.')).toBeInTheDocument()
  })
})
