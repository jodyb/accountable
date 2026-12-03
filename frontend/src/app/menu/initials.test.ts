import { describe, expect, it } from 'vitest'
import { initials } from './initials'

describe('initials', () => {
  it.each([
    ['Sam Rivera', 'SR'],
    ['jody.baty', 'JB'],
    ['alex', 'A'],
    ['', ''],
    ['   ', ''],
    ['Mary Ann de la Cruz', 'MC'],
    ['ana-maria_lopez', 'AL'],
    ['élodie durand', 'ÉD'],
  ])('%j gives %j', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})
