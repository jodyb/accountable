import { describe, expect, it } from 'vitest'
import { highlight } from './highlight'

describe('highlight', () => {
  it('splits a name around the match in any case', () => {
    expect(highlight('Northwind Logistics', 'WIND')).toEqual({
      before: 'North',
      match: 'wind',
      after: ' Logistics',
    })
    expect(highlight('École Montessori', 'éco')).toEqual({
      before: '',
      match: 'Éco',
      after: 'le Montessori',
    })
  })

  it('leaves a name whole when the text is not in it', () => {
    expect(highlight('Atlas', 'zz')).toEqual({ before: 'Atlas', match: '', after: '' })
    expect(highlight('Atlas', '  ')).toEqual({ before: 'Atlas', match: '', after: '' })
  })

  it('leaves a name whole when lower case changes its length', () => {
    expect(highlight('İstanbul Ltd', 'ltd')).toEqual({
      before: 'İstanbul Ltd',
      match: '',
      after: '',
    })
  })
})
