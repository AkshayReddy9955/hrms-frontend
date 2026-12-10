import { buildXlsx } from './xlsx'

/**
 * Turns an on-screen <table> into an Excel (.xlsx) or CSV download. It exports exactly what
 * the user sees (current filters, current page): header row from <thead>,
 * one line per visible body row. Action/button columns and "no results"
 * placeholder rows are left out. The file carries a UTF-8 byte-order mark so
 * Excel opens accents and non-Latin names correctly.
 */

const clean = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim()

/** Stops spreadsheet apps from running a cell that begins with a formula character. */
function neutralise(value: string): string {
  if (/^[=@]/.test(value)) return `'${value}`
  if (/^[+-]/.test(value) && !/^[+-]?[\d.,]+%?$/.test(value)) return `'${value}`
  return value
}

function csvCell(value: string): string {
  const v = neutralise(value)
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

export interface TableData {
  headers: string[]
  rows: string[][]
}

export function readTable(table: HTMLTableElement): TableData {
  const headCells = Array.from(table.querySelectorAll<HTMLTableCellElement>('thead tr:last-child th, thead tr:last-child td'))
  const bodyRows = Array.from(table.querySelectorAll<HTMLTableRowElement>('tbody tr')).filter((tr) => {
    const cells = tr.cells
    if (cells.length === 0) return false
    if (cells.length === 1 && cells[0].colSpan > 1) return false // empty-state / detail row
    return tr.getClientRects().length > 0 // skip hidden rows
  })

  const width = Math.max(headCells.length, ...bodyRows.map((r) => r.cells.length), 0)
  const headers = Array.from({ length: width }, (_, i) => clean(headCells[i]?.innerText ?? headCells[i]?.textContent))
  const keep = headers.map((h) => h !== '' && !/^actions?$/i.test(h))

  return {
    headers: headers.filter((_, i) => keep[i]),
    rows: bodyRows.map((tr) =>
      Array.from({ length: width }, (_, i) => clean(tr.cells[i]?.innerText ?? tr.cells[i]?.textContent)).filter((_, i) => keep[i]),
    ),
  }
}

export function toCsv({ headers, rows }: TableData): string {
  return [headers, ...rows].map((line) => line.map(csvCell).join(',')).join('\r\n')
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)

function baseNameFor(table: HTMLTableElement): string {
  const page = clean(document.querySelector('.page-content h1')?.textContent)
  const card = table.closest('.card, .modal')
  const section = clean(card?.querySelector('h2, h3')?.textContent)
  const parts = [page, section && section !== page ? section : ''].filter(Boolean).map(slug).filter(Boolean)
  const date = new Date().toISOString().slice(0, 10)
  return `${parts.join('-') || 'export'}-${date}`
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportTable(table: HTMLTableElement, format: 'xlsx' | 'csv' = 'xlsx'): number {
  const data = readTable(table)
  const base = baseNameFor(table)
  if (format === 'csv') {
    download(new Blob(['\uFEFF', toCsv(data)], { type: 'text/csv;charset=utf-8' }), `${base}.csv`)
  } else {
    const sheet = clean(table.closest('.card, .modal')?.querySelector('h2, h3')?.textContent) || clean(document.querySelector('.page-content h1')?.textContent)
    download(buildXlsx(data.headers, data.rows, sheet || 'Export'), `${base}.xlsx`)
  }
  return data.rows.length
}

export function countExportableRows(table: HTMLTableElement): number {
  return readTable(table).rows.length
}
