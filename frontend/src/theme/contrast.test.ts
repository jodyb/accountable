// Dark mode meets WCAG AA (D6): 4.5:1 for text, 3:1 for icons, focus rings, field
// edges and chart marks. Light mode keeps today's colors, so only dark is checked.
// Pairs are grouped by role token; a pair used in CSS but missing here goes unchecked.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

type Rgba = [number, number, number, number]
type Tokens = Record<string, string>

const css = readFileSync(join(import.meta.dirname, 'tokens.css'), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
)

function block(selector: RegExp): Tokens {
  const body = css.match(new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`))?.[1]
  if (!body) throw new Error(`no ${selector} block in tokens.css`)
  const tokens: Tokens = {}
  for (const decl of body.split(';')) {
    const at = decl.indexOf(':')
    const name = decl.slice(0, at).trim()
    if (name.startsWith('--')) tokens[name] = decl.slice(at + 1).trim()
  }
  return tokens
}

const light = block(/:root/)
const dark = { ...light, ...block(/\[data-theme=["']dark["']\]/) }

function resolve(tokens: Tokens, name: string): string {
  const value = tokens[name]
  if (value === undefined) throw new Error(`unknown token ${name}`)
  const ref = value.match(/^var\((--[\w-]+)\)$/)
  return ref ? resolve(tokens, ref[1]) : value
}

function parse(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1]
  if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(1) as Rgba
  const rgba = value.match(/^rgba?\(([^)]+)\)$/)?.[1]
  if (rgba) {
    const [r, g, b, a = 1] = rgba.split(',').map(Number)
    return [r, g, b, a]
  }
  throw new Error(`not a plain color: ${value}`)
}

/** A token, optionally at an opacity, laid over a solid background. */
function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1]
}

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** "--token", "--token@--opacity-token" (at an opacity) or "mix(--a 35%, --b)" (CSS color-mix in srgb). */
function color(spec: string, background?: Rgba): Rgba {
  const mix = spec.match(/^mix\((--[\w-]+) (\d+)%, (--[\w-]+)\)$/)
  if (mix) {
    const [a, b] = [color(mix[1]), color(mix[3])]
    const w = Number(mix[2]) / 100
    return [0, 1, 2].map((i) => a[i] * w + b[i] * (1 - w)).concat(1) as Rgba
  }
  const [name, alpha] = spec.split('@')
  const c = parse(resolve(dark, name))
  if (alpha) c[3] = Number(alpha.startsWith('--') ? resolve(dark, alpha) : alpha)
  return background ? over(c, background) : c
}

function check(fg: string, bg: string): number {
  const background = color(bg)
  return ratio(color(fg, background), background)
}

const surfaces = ['--page', '--panel', '--overlay', '--soft']
const TEXT = 4.5
const UI = 3

const textPairs: [string, string[]][] = [
  ['--ink', [...surfaces, '--board', '--board-closed', '--raspberry-field', '--toast']],
  ['--muted', [...surfaces, '--board', '--board-closed']],
  ['--cerulean', ['--page', '--panel']], // links and breadcrumbs
  ['--seagreen-ink', ['--panel', '--seagreen-wash']],
  ['--marigold-ink', ['--panel', '--marigold-wash']],
  ['--coral-ink', ['--panel', '--coral-wash']],
  ['--cerulean-ink', ['--panel', '--cerulean-wash']],
  ['--raspberry-ink', ['--panel', '--page', '--overlay', '--raspberry-wash']],
  ['--on-strong', ['--strong-cerulean', '--strong-raspberry']],
  ['--on-bright', ['--seagreen', '--seagreen-tint', '--marigold', '--coral']],
  ['--panel', ['--ink']], // the selected segment
  ['--toast-ink', ['--toast', '--strong-raspberry']],
  ['--sidebar-ink', ['--sidebar']],
  ['--sidebar-title', ['--sidebar']],
  // Finished steps on the stage tracker: the stage color mixed toward --mix-base.
  [
    '--ink',
    ['--strong-cerulean', '--marigold', '--coral', '--seagreen-tint'].map(
      (s) => `mix(${s} 35%, --mix-base)`,
    ),
  ],
]

const uiPairs: [string, string[]][] = [
  ['--cerulean', ['--page', '--panel', '--overlay', '--soft']], // focus rings, chart bars
  ['--cerulean@--current-bar-opacity', ['--panel']], // this month's bar
  ['--seagreen', ['--panel']], // revenue line, funnel
  ['--strong-cerulean', ['--panel']], // funnel and stage chips
  ['--strong-raspberry', ['--panel']],
  ['--marigold', ['--panel']],
  ['--coral', ['--panel']],
  ['--seagreen-tint', ['--panel']],
  ['--raspberry', ['--panel', '--raspberry-field']], // error rings, overdue boxes
  ['--muted', ['--panel']], // table action icons
  ['--cerulean', ['--cerulean-wash']], // activity icons
  ['--raspberry-ink', ['--raspberry-wash']], // delete dialog icon
]

describe('dark mode contrast', () => {
  for (const [fg, bgs] of textPairs)
    for (const bg of bgs)
      it(`text ${fg} on ${bg} meets ${TEXT}:1`, () => {
        expect(check(fg, bg)).toBeGreaterThanOrEqual(TEXT)
      })

  for (const [fg, bgs] of uiPairs)
    for (const bg of bgs)
      it(`${fg} against ${bg} meets ${UI}:1`, () => {
        expect(check(fg, bg)).toBeGreaterThanOrEqual(UI)
      })

  it('form fields have an edge that meets 3:1 against panels and overlays', () => {
    const edge = resolve(dark, '--field-ring').match(/#[0-9a-f]{6}/i)?.[0]
    expect(edge, '--field-ring names a color').toBeDefined()
    for (const bg of ['--panel', '--overlay'])
      expect(ratio(parse(edge!), color(bg))).toBeGreaterThanOrEqual(UI)
  })

  it("the select chevron meets 3:1 against the field's fill", () => {
    const stroke = resolve(dark, '--chevron').match(/stroke='%23([0-9a-f]{6})'/i)?.[1]
    expect(stroke, '--chevron has a stroke color').toBeDefined()
    expect(ratio(parse(`#${stroke}`), color('--soft'))).toBeGreaterThanOrEqual(UI)
  })
})

describe('contrast math', () => {
  it('matches the WCAG figures for known pairs', () => {
    expect(ratio(parse('#000000'), parse('#ffffff'))).toBeCloseTo(21)
    expect(ratio(parse('#777777'), parse('#ffffff'))).toBeCloseTo(4.48, 2)
  })

  it('blends a see-through color over its background', () => {
    expect(over([255, 255, 255, 0.5], [0, 0, 0, 1])).toEqual([127.5, 127.5, 127.5, 1])
  })

  it('reads light values from :root and dark values from the dark block', () => {
    expect(resolve(light, '--page')).toBe('#f0f4f5')
    expect(resolve(dark, '--page').toLowerCase()).toBe('#04232e')
    expect(resolve(dark, '--panel').toLowerCase()).toBe('#000000')
  })
})
