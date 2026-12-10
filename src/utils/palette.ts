/**
 * User-selectable accent colour. The light/dark theme is separate: the accent is recomputed for whichever mode is
 * active, so every palette works in both. Stored per browser in localStorage ("hrms-palette").
 */
export interface PalettePreset {
  id: string
  label: string
  color: string
}

export const PALETTE_PRESETS: PalettePreset[] = [
  { id: 'indigo', label: 'Indigo', color: '#4f46e5' },
  { id: 'blue', label: 'Blue', color: '#2563eb' },
  { id: 'teal', label: 'Teal', color: '#0f766e' },
  { id: 'emerald', label: 'Emerald', color: '#059669' },
  { id: 'orange', label: 'Orange', color: '#c2410c' },
  { id: 'rose', label: 'Rose', color: '#e11d48' },
  { id: 'purple', label: 'Purple', color: '#7e22ce' },
  { id: 'slate', label: 'Slate', color: '#475569' },
]

export const DEFAULT_PALETTE_COLOR = PALETTE_PRESETS[0].color
export const PALETTE_STORAGE_KEY = 'hrms-palette'

type Mode = 'light' | 'dark'
type Rgb = [number, number, number]

const HEX = /^#[0-9a-fA-F]{6}$/

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX.test(value)
}

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
}

function toHex([r, g, b]: Rgb): string {
  return '#' + [r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
}

/** Blend a toward b; amount 0 = a, 1 = b. */
function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  return [a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount]
}

const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

function contrastWithWhite(rgb: Rgb): number {
  return 1.05 / (luminance(rgb) + 0.05)
}

/** Darken until white text on it is readable (AA, 4.5:1) -- buttons use white text. */
function ensureWhiteTextContrast(rgb: Rgb): Rgb {
  let out = rgb
  for (let i = 0; i < 20 && contrastWithWhite(out) < 4.5; i++) out = mix(out, BLACK, 0.08)
  return out
}

/** The CSS variables to set for an accent colour in the given mode. */
export function paletteVariables(baseHex: string, mode: Mode): Record<string, string> {
  const base = toRgb(isHexColor(baseHex) ? baseHex : DEFAULT_PALETTE_COLOR)
  const rgba = (rgb: Rgb, a: number) => `rgba(${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}, ${a})`
  if (mode === 'dark') {
    const primary = mix(base, WHITE, 0.4)
    return {
      '--color-primary': toHex(primary),
      '--color-primary-hover': toHex(mix(base, WHITE, 0.2)),
      '--color-primary-active': toHex(mix(base, WHITE, 0.75)),
      '--color-primary-soft': rgba(primary, 0.16),
      '--color-primary-soft-strong': rgba(primary, 0.3),
    }
  }
  const primary = ensureWhiteTextContrast(base)
  return {
    '--color-primary': toHex(primary),
    '--color-primary-hover': toHex(mix(primary, BLACK, 0.12)),
    '--color-primary-active': toHex(mix(primary, BLACK, 0.25)),
    '--color-primary-soft': toHex(mix(primary, WHITE, 0.92)),
    '--color-primary-soft-strong': toHex(mix(primary, WHITE, 0.84)),
  }
}

const VARIABLE_NAMES = Object.keys(paletteVariables(DEFAULT_PALETTE_COLOR, 'light'))

export function loadPaletteColor(): string {
  try {
    const stored = localStorage.getItem(PALETTE_STORAGE_KEY)
    return isHexColor(stored) ? stored.toLowerCase() : DEFAULT_PALETTE_COLOR
  } catch {
    return DEFAULT_PALETTE_COLOR
  }
}

export function savePaletteColor(color: string): void {
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, color)
  } catch {
    // storage unavailable (private browsing etc.) -- the choice lasts until reload
  }
}

function currentMode(): Mode {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

/** Applies the colour for the current light/dark mode. The default colour clears the overrides (stylesheet values). */
export function applyPalette(color: string): void {
  const style = document.documentElement.style
  if (color.toLowerCase() === DEFAULT_PALETTE_COLOR) {
    VARIABLE_NAMES.forEach((name) => style.removeProperty(name))
  } else {
    Object.entries(paletteVariables(color, currentMode())).forEach(([name, value]) => style.setProperty(name, value))
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', color)
}

/** Call once at startup: applies the saved colour and re-applies it whenever the light/dark mode changes. */
export function initPalette(): void {
  applyPalette(loadPaletteColor())
  new MutationObserver(() => applyPalette(loadPaletteColor())).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
}

export const PALETTE_CHANGED_EVENT = 'hrms-palette-changed'

/** Saves, applies and announces a colour (so open menus update). Does not touch the server. */
export function setPaletteColor(color: string): void {
  savePaletteColor(color)
  applyPalette(color)
  window.dispatchEvent(new Event(PALETTE_CHANGED_EVENT))
}
