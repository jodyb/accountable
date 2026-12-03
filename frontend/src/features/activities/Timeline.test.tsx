import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { displayDate } from '../../lib/format'
import { fakeApi } from '../../test/fakeApi'
import { CALL, NOTE, SAM } from '../../test/fixtures'
import { renderApp } from '../../test/renderApp'
import { StageChangeText } from './Timeline'

afterEach(() => vi.unstubAllGlobals())

describe('StageChangeText', () => {
  it('bolds the two stage names', () => {
    const { container } = render(<StageChangeText text="Moved from Proposal to Negotiation" />)
    expect(container.textContent).toBe('Moved from Proposal to Negotiation')
    expect([...container.querySelectorAll('b')].map((b) => b.textContent)).toEqual([
      'Proposal',
      'Negotiation',
    ])
  })

  it('shows other text as it is', () => {
    const { container } = render(<StageChangeText text="Something else" />)
    expect(container.textContent).toBe('Something else')
    expect(container.querySelector('b')).toBeNull()
  })
})

describe('Timeline', () => {
  it('shows who added each entry after its date', async () => {
    fakeApi({ 'GET /contacts/1/timeline': [{ ...NOTE, created_by: SAM }, CALL] })
    renderApp('/contacts/1')
    const [note, call] = await screen.findAllByTestId('timeline-entry')
    expect(note).toHaveTextContent(`${displayDate(NOTE.occurred_on)} · Sam Rivera`)
    expect(call).toHaveTextContent(`${displayDate(CALL.occurred_on)} · Sample data`)
  })
})
