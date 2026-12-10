import { useEffect } from 'react'
import { countExportableRows, exportTable } from '../utils/tableExport'

const MARK = 'data-table-export'

/**
 * Adds "Export Excel" and "CSV" buttons above every data table on the pages it is
 * enabled for (the admin and manager areas), so any list can be taken into
 * Excel without each page wiring its own button. It renders nothing itself:
 * it watches the page for tables, puts a small bar just before each one and
 * keeps it in sync (hidden while a table has no rows, removed when its table
 * goes away). Add `data-no-export` to a table to opt it out.
 */
export function TableExport({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    const bars = new Map<HTMLTableElement, HTMLElement>()

    function removeBar(table: HTMLTableElement) {
      bars.get(table)?.remove()
      bars.delete(table)
    }

    function sync() {
      for (const table of Array.from(bars.keys())) {
        if (!enabled || !table.isConnected) removeBar(table)
      }
      if (!enabled) return
      document.querySelectorAll<HTMLTableElement>('.page-content table, .modal table').forEach((table) => {
        if (table.hasAttribute('data-no-export')) return
        const anchor = table.parentElement?.classList.contains('table-scroll') ? table.parentElement : table
        let bar = bars.get(table)
        if (!bar) {
          bar = document.createElement('div')
          bar.className = 'table-export-bar'
          bar.setAttribute(MARK, '')
          const add = (label: string, title: string, format: 'xlsx' | 'csv', primary: boolean) => {
            const button = document.createElement('button')
            button.type = 'button'
            button.className = `btn ${primary ? '' : 'btn-secondary'} btn-sm table-export-btn`
            button.title = title
            button.textContent = label
            button.addEventListener('click', () => exportTable(table, format))
            bar!.appendChild(button)
          }
          add('Export Excel', 'Download the rows shown in this table as an Excel (.xlsx) file', 'xlsx', true)
          add('CSV', 'Download the rows shown in this table as a CSV file (for imports and other systems)', 'csv', false)
          bars.set(table, bar)
        }
        if (bar.nextElementSibling !== anchor) anchor.parentElement?.insertBefore(bar, anchor)
        bar.hidden = countExportableRows(table) === 0
      })
    }

    let frame = 0
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(sync)
    }
    const observer = new MutationObserver((mutations) => {
      // Ignore the changes this component makes itself.
      if (mutations.every((m) => [...m.addedNodes, ...m.removedNodes].every((n) => n instanceof HTMLElement && n.hasAttribute(MARK)))) return
      schedule()
    })
    observer.observe(document.body, { childList: true, subtree: true })
    schedule()

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      for (const table of Array.from(bars.keys())) removeBar(table)
    }
  }, [enabled])

  return null
}
