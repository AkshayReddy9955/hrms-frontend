import { describe, expect, it } from 'vitest'
import { DEFAULT_PALETTE_COLOR, isHexColor, paletteVariables } from './palette'

describe('palette', () => {
  it('validates hex colours', () => {
    expect(isHexColor('#12abEF')).toBe(true)
    expect(isHexColor('12abef')).toBe(false)
    expect(isHexColor('#fff')).toBe(false)
    expect(isHexColor(null)).toBe(false)
  })

  it('darkens a pale colour so white button text stays readable in light mode', () => {
    const yellow = paletteVariables('#ffeb3b', 'light')['--color-primary']
    expect(yellow).not.toBe('#ffeb3b')
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(yellow.slice(i, i + 2), 16))
    expect(r + g + b).toBeLessThan(255 + 235 + 59)
  })

  it('keeps the base colour in light mode when contrast is already fine', () => {
    expect(paletteVariables(DEFAULT_PALETTE_COLOR, 'light')['--color-primary']).toBe(DEFAULT_PALETTE_COLOR)
  })

  it('produces a lighter accent and translucent soft tones in dark mode', () => {
    const vars = paletteVariables('#2563eb', 'dark')
    expect(vars['--color-primary']).not.toBe('#2563eb')
    expect(vars['--color-primary-soft']).toMatch(/^rgba\(/)
  })

  it('falls back to the default for an invalid colour', () => {
    expect(paletteVariables('nope', 'light')).toEqual(paletteVariables(DEFAULT_PALETTE_COLOR, 'light'))
  })
})
