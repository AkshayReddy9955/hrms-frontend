import { useEffect, useRef, useState } from 'react'
import { saveAccentColor } from '../api/preferences'
import { getStoredToken } from '../api/client'
import {
  DEFAULT_PALETTE_COLOR,
  PALETTE_CHANGED_EVENT,
  PALETTE_PRESETS,
  isHexColor,
  loadPaletteColor,
  setPaletteColor,
} from '../utils/palette'
import { getTheme, setTheme, type Theme } from '../utils/theme'
import { Icon } from './Icon'

/** One "Appearance" menu: light/dark mode and the accent colour (preset swatches or any custom colour). */
export function PaletteMenu() {
  const [open, setOpen] = useState(false)
  const [color, setColor] = useState(loadPaletteColor)
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const rootRef = useRef<HTMLDivElement>(null)

  // Follows changes made elsewhere (e.g. the saved colour arriving from the server after sign-in).
  useEffect(() => {
    const sync = () => setColor(loadPaletteColor())
    window.addEventListener(PALETTE_CHANGED_EVENT, sync)
    return () => window.removeEventListener(PALETTE_CHANGED_EVENT, sync)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  function choose(next: string) {
    if (!isHexColor(next)) return
    const normalised = next.toLowerCase()
    setColor(normalised)
    setPaletteColor(normalised)
    // Signed in: also keep it on the server so it follows the person to other browsers. Failure is harmless.
    if (getStoredToken()) {
      saveAccentColor(normalised === DEFAULT_PALETTE_COLOR ? null : normalised).catch(() => {})
    }
  }

  function chooseTheme(next: Theme) {
    setThemeState(next)
    setTheme(next)
  }

  const isPreset = PALETTE_PRESETS.some((p) => p.color === color)

  return (
    <div className="palette-menu" ref={rootRef}>
      <button
        type="button"
        className="btn btn-secondary btn-sm theme-toggle"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Appearance: mode and colours"
        title="Appearance"
      >
        <Icon name="palette" size={14} />
      </button>
      {open && (
        <div className="palette-panel" role="dialog" aria-label="Appearance">
          <div className="palette-title">Mode</div>
          <div className="palette-modes" role="group" aria-label="Light or dark mode">
            {(['light', 'dark'] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={`palette-mode${theme === m ? ' selected' : ''}`}
                aria-pressed={theme === m}
                onClick={() => chooseTheme(m)}
              >
                <Icon name={m === 'light' ? 'sun' : 'moon'} size={14} />
                {m === 'light' ? 'Light' : 'Dark'}
              </button>
            ))}
          </div>
          <div className="palette-title">Colour palette</div>
          <div className="palette-swatches">
            {PALETTE_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`palette-swatch${p.color === color ? ' selected' : ''}`}
                style={{ background: p.color }}
                onClick={() => choose(p.color)}
                aria-label={p.label}
                aria-pressed={p.color === color}
                title={p.label}
              />
            ))}
          </div>
          <label className="palette-custom">
            <span>Custom colour</span>
            <input
              type="color"
              value={color}
              onChange={(e) => choose(e.target.value)}
              aria-label="Pick a custom colour"
              className={!isPreset ? 'selected' : undefined}
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => choose(DEFAULT_PALETTE_COLOR)}
            disabled={color === DEFAULT_PALETTE_COLOR}
          >
            Reset to default
          </button>
        </div>
      )}
    </div>
  )
}
