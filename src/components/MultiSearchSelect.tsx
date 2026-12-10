import { useMemo, useState, type KeyboardEvent } from 'react'
import type { SearchSelectOption } from './SearchSelect'
import { fuzzyMatch } from '../utils/fuzzy'

interface MultiSearchSelectProps {
  id?: string
  options: SearchSelectOption[]
  values: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  loading?: boolean
  emptyMessage?: string
}

/**
 * Multi-select sibling of SearchSelect: picked options show as removable
 * chips, and the input filters whatever's left to pick from — same
 * no-ids-visible idea, just for a field that can hold more than one value
 * (e.g. WFH's take-home assets / requested asset categories).
 */
export function MultiSearchSelect({
  id,
  options,
  values,
  onChange,
  placeholder,
  loading,
  emptyMessage,
}: MultiSearchSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)

  const selectedOptions = values.map((v) => options.find((o) => o.value === v)).filter((o): o is SearchSelectOption => !!o)

  const available = useMemo(() => options.filter((o) => !values.includes(o.value)), [options, values])

  const filtered = useMemo(() => {
    if (!query.trim()) return available
    return available.filter((o) => fuzzyMatch(o.label, query) || fuzzyMatch(o.sublabel, query))
  }, [available, query])

  function handlePick(opt: SearchSelectOption) {
    onChange([...values, opt.value])
    setQuery('')
    setHighlighted(0)
  }

  function handleRemove(value: string) {
    onChange(values.filter((v) => v !== value))
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setOpen(true)
      setHighlighted(0)
      return
    }
    if (!open) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlighted((h) => Math.min(h + 1, Math.max(filtered.length - 1, 0)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted((h) => Math.max(h - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const opt = filtered[highlighted]
      if (opt) handlePick(opt)
    } else if (e.key === 'Escape') {
      setOpen(false)
    } else if (e.key === 'Backspace' && query === '' && selectedOptions.length > 0) {
      handleRemove(selectedOptions[selectedOptions.length - 1].value)
    }
  }

  return (
    <div className="search-select">
      {selectedOptions.length > 0 && (
        <div className="search-select-chips">
          {selectedOptions.map((opt) => (
            <span key={opt.value} className="search-select-chip">
              {opt.label}
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleRemove(opt.value)}
                aria-label={`Remove ${opt.label}`}
              >
                &times;
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="search-select-input-wrap">
        <input
          id={id}
          type="text"
          autoComplete="off"
          placeholder={loading ? 'Loading…' : (placeholder ?? 'Search…')}
          value={query}
          onFocus={() => {
            setOpen(true)
            setHighlighted(0)
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
      </div>
      {open && (
        <ul className="search-select-list">
          {filtered.length === 0 && (
            <li className="search-select-empty">{emptyMessage ?? (available.length === 0 ? 'Nothing left to pick' : 'No matches')}</li>
          )}
          {filtered.map((opt, i) => (
            <li
              key={opt.value}
              className={`search-select-option${i === highlighted ? ' highlighted' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handlePick(opt)}
              onMouseEnter={() => setHighlighted(i)}
            >
              <span>{opt.label}</span>
              {opt.sublabel && <span className="search-select-sublabel">{opt.sublabel}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
