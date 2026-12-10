import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { fuzzyMatch } from '../utils/fuzzy'

export interface SearchSelectOption {
  value: string
  label: string
  sublabel?: string
}

interface SearchSelectProps {
  id?: string
  options: SearchSelectOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  loading?: boolean
  disabled?: boolean
  emptyMessage?: string
  /**
   * Opt-in server-side search. When provided, the dropdown list comes from
   * calling this (debounced as the admin types, see debounceMs) instead of
   * client-side-filtering `options` — same combobox UI either way, so every
   * existing static-`options` caller is unaffected by this prop's mere
   * existence.
   *
   * `options` still matters in this mode, but for a different job: with a
   * server-side search there's no full list on hand to resolve the label
   * for whatever `value` already is (e.g. an id the page got from some
   * other fetch, not from picking it out of this dropdown) the moment the
   * component mounts or `value` changes without the dropdown having been
   * opened/queried yet. Pass a small "seed" array — typically just
   * `[{value, label}]` for the current selection, built from data the page
   * already has on hand for other reasons — and it's consulted alongside
   * whatever loadOptions has already returned. Leave it `[]` when `value`
   * only ever gets set via a pick from this dropdown itself (loadOptions'
   * own results already cover the label then). See AdminEmployeesPage's
   * manager/team-lead pickers for a worked seeded example, and its plain
   * "Choose an employee" picker for the `[]` case.
   */
  loadOptions?: (query: string) => Promise<SearchSelectOption[]>
  /** Debounce window for loadOptions, in ms. Default 250 — long enough to
   *  skip a request per keystroke on a fast typer, short enough that the
   *  list still feels responsive. */
  debounceMs?: number
}

/**
 * A minimal, dependency-free searchable dropdown ("combobox"). Nobody using
 * this app should ever need to know or type a numeric database id — pick a
 * person/place/thing by name instead, and its id travels along invisibly as
 * `value`. Not a full ARIA combobox implementation, just click- and
 * keyboard-friendly (arrow keys + Enter to pick, Escape to close).
 *
 * Two backing modes, chosen per instance by whether `loadOptions` is
 * passed: a small/bounded/near-static list (roles, categories, shift
 * types — the vast majority of this app's pickers) still just passes the
 * full `options` array and gets the original pure-client-side filtering;
 * a list that scales with headcount/time/activity (the employee pickers)
 * passes `loadOptions` instead so the dropdown only ever holds one small
 * server-searched page at a time, however large the underlying table
 * grows — see api/employees.ts's searchEmployeeOptions() for the employee
 * case this was built for.
 */
export function SearchSelect({
  id,
  options,
  value,
  onChange,
  placeholder,
  loading,
  disabled,
  emptyMessage,
  loadOptions,
  debounceMs = 250,
}: SearchSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [highlighted, setHighlighted] = useState(0)
  const [remoteOptions, setRemoteOptions] = useState<SearchSelectOption[]>([])
  const [remoteLoading, setRemoteLoading] = useState(false)
  // Guards against a slow earlier response overwriting a faster later one:
  // only the response for the most recently issued request is allowed to
  // land in state. Same class of race as any other "cancel the stale one"
  // problem, just client-side rather than the batch-prefetch races
  // elsewhere in this app's backend.
  const requestIdRef = useRef(0)

  useEffect(() => {
    if (!loadOptions || !open) return
    const requestId = ++requestIdRef.current
    setRemoteLoading(true)
    const timer = setTimeout(() => {
      loadOptions(query)
        .then((results) => {
          if (requestIdRef.current === requestId) setRemoteOptions(results)
        })
        .catch(() => {
          if (requestIdRef.current === requestId) setRemoteOptions([])
        })
        .finally(() => {
          if (requestIdRef.current === requestId) setRemoteLoading(false)
        })
    }, debounceMs)
    return () => {
      clearTimeout(timer)
      // If the dropdown closed (or the query changed again) before the
      // debounced fetch ever fired, remoteLoading was already flipped true
      // above but nothing downstream will ever flip it back — the
      // .finally() that normally does that lives inside the timeout body,
      // which this cleanup just cancelled. Reset it here so an
      // empty-value picker doesn't get stuck showing "Loading…" as its
      // closed-state placeholder. Harmless when a new effect run is about
      // to set it true again immediately after (same synchronous
      // cleanup-then-effect swap, before anything paints).
      setRemoteLoading(false)
    }
    // loadOptions is expected to be a useCallback-memoized reference from
    // the caller (stable across renders unless its own real dependencies
    // change) — see SearchSelect's own doc comment's worked examples.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadOptions, open, query, debounceMs])

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? remoteOptions.find((o) => o.value === value) ?? null,
    [options, remoteOptions, value],
  )

  const filtered = useMemo(() => {
    if (loadOptions) return remoteOptions
    if (!query.trim()) return options
    return options.filter((o) => fuzzyMatch(o.label, query) || fuzzyMatch(o.sublabel, query))
  }, [loadOptions, remoteOptions, options, query])

  const effectiveLoading = loading || remoteLoading

  function handleSelect(opt: SearchSelectOption) {
    onChange(opt.value)
    setQuery('')
    setOpen(false)
  }

  function handleClear(e: MouseEvent) {
    e.stopPropagation()
    onChange('')
    setQuery('')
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
      if (opt) handleSelect(opt)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="search-select">
      <div className="search-select-input-wrap">
        <input
          id={id}
          type="text"
          autoComplete="off"
          disabled={disabled}
          placeholder={effectiveLoading ? 'Loading…' : (placeholder ?? 'Search…')}
          value={open ? query : (selected?.label ?? '')}
          onFocus={() => {
            setOpen(true)
            setQuery('')
            setHighlighted(0)
          }}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
            setHighlighted(0)
          }}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        {selected && !open && (
          <button
            type="button"
            className="search-select-clear"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            aria-label="Clear selection"
          >
            &times;
          </button>
        )}
      </div>
      {open && (
        <ul className="search-select-list">
          {filtered.length === 0 && (
            <li className="search-select-empty">{effectiveLoading ? 'Searching…' : (emptyMessage ?? 'No matches')}</li>
          )}
          {filtered.map((opt, i) => (
            <li
              key={opt.value}
              className={`search-select-option${i === highlighted ? ' highlighted' : ''}${opt.value === value ? ' selected' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(opt)}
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
