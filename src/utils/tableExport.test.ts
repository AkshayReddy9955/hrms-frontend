import { beforeAll, describe, expect, it } from 'vitest'
import { readTable, toCsv } from './tableExport'

function table(html: string): HTMLTableElement {
  document.body.innerHTML = `<table>${html}</table>`
  return document.querySelector('table') as HTMLTableElement
}

// jsdom has no layout, so every element reports zero client rects and would
// look "hidden". Pretend rows are visible unless they carry the hidden flag.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'getClientRects', {
    configurable: true,
    value(this: HTMLElement) {
      return this.hasAttribute('hidden') ? [] : [{}]
    },
  })
})

describe('readTable', () => {
  it('reads headers and body rows as text', () => {
    const t = table(`
      <thead><tr><th>Name</th><th>Dept</th></tr></thead>
      <tbody>
        <tr><td> Priya   Nair </td><td>HR</td></tr>
        <tr><td>Ravi Kumar</td><td>Engineering</td></tr>
      </tbody>`)
    expect(readTable(t)).toEqual({
      headers: ['Name', 'Dept'],
      rows: [
        ['Priya Nair', 'HR'],
        ['Ravi Kumar', 'Engineering'],
      ],
    })
  })

  it('leaves out action and unnamed columns', () => {
    const t = table(`
      <thead><tr><th></th><th>Name</th><th>Actions</th></tr></thead>
      <tbody><tr><td><input type="checkbox"></td><td>Priya</td><td><button>View</button></td></tr></tbody>`)
    expect(readTable(t)).toEqual({ headers: ['Name'], rows: [['Priya']] })
  })

  it('skips the "no results" placeholder and hidden rows', () => {
    const t = table(`
      <thead><tr><th>Name</th></tr></thead>
      <tbody>
        <tr><td colspan="3">Nothing found</td></tr>
        <tr hidden><td>Hidden person</td></tr>
        <tr><td>Visible person</td></tr>
      </tbody>`)
    expect(readTable(t).rows).toEqual([['Visible person']])
  })
})

describe('toCsv', () => {
  it('joins with CRLF and quotes cells containing commas, quotes or line breaks', () => {
    const csv = toCsv({ headers: ['A', 'B'], rows: [['x, y', 'say "hi"'], ['line1\nline2', 'plain']] })
    expect(csv).toBe('A,B\r\n"x, y","say ""hi"""\r\n"line1\nline2",plain')
  })

  it('stops spreadsheet formulas from running but keeps real negative numbers', () => {
    const csv = toCsv({ headers: ['v'], rows: [['=SUM(A1)'], ['@cmd'], ['-5'], ['+12.5'], ['-HD-1'], ['45%']] })
    expect(csv.split('\r\n').slice(1)).toEqual(["'=SUM(A1)", "'@cmd", '-5', '+12.5', "'-HD-1", '45%'])
  })
})
