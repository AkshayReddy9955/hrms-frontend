// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildXlsx } from './xlsx'

/** Minimal reader for the stored (uncompressed) ZIP that buildXlsx writes. */
function readZip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const files = new Map<string, string>()
  let eocd = bytes.length - 22
  while (view.getUint32(eocd, true) !== 0x06054b50) eocd--
  const count = view.getUint16(eocd + 10, true)
  let p = view.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(p, true)).toBe(0x02014b50)
    const size = view.getUint32(p + 24, true)
    const nameLen = view.getUint16(p + 28, true)
    const local = view.getUint32(p + 42, true)
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    expect(view.getUint32(local, true)).toBe(0x04034b50)
    const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    files.set(name, dec.decode(bytes.subarray(dataStart, dataStart + size)))
    p += 46 + nameLen
  }
  return files
}

async function build(headers: string[], rows: string[][], name?: string) {
  const blob = buildXlsx(headers, rows, name)
  return readZip(new Uint8Array(await blob.arrayBuffer()))
}

describe('buildXlsx', () => {
  it('writes every part an .xlsx needs', async () => {
    const files = await build(['Name'], [['Priya']])
    expect([...files.keys()].sort()).toEqual(
      ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml'].sort(),
    )
  })

  it('stores numbers as numbers and keeps IDs with leading zeros or letters as text', async () => {
    const sheet = (await build(['Code', 'Amount'], [['0042', '12.5'], ['HD-000042', '7']])).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('<c r="A2" t="inlineStr"><is><t xml:space="preserve">0042</t></is></c>')
    expect(sheet).toContain('<c r="B2"><v>12.5</v></c>')
    expect(sheet).toContain('<c r="A3" t="inlineStr"><is><t xml:space="preserve">HD-000042</t></is></c>')
    expect(sheet).toContain('<c r="B3"><v>7</v></c>')
  })

  it('escapes XML characters and strips control characters', async () => {
    const sheet = (await build(['N'], [['Tom & <Jerry> "x"\u0001']])).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('Tom &amp; &lt;Jerry&gt; &quot;x&quot;')
    expect(sheet).not.toContain('\u0001')
  })

  it('freezes the header row, adds filters and sizes the columns', async () => {
    const sheet = (await build(['A', 'B'], [['x', 'a much longer value here']])).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('state="frozen"')
    expect(sheet).toContain('<autoFilter ref="A1:B2"/>')
    expect(sheet).toMatch(/<col min="2" max="2" width="\d+" customWidth="1"\/>/)
  })

  it('names the sheet safely (no forbidden characters, at most 31 characters)', async () => {
    const wb = (await build(['A'], [], 'Reports: Q1/Q2 [final] with a very long title indeed')).get('xl/workbook.xml')!
    const name = /sheet name="([^"]*)"/.exec(wb)![1]
    expect(name.length).toBeLessThanOrEqual(31)
    expect(name).not.toMatch(/[[\]:*?/\\]/)
  })

  it('copes with an empty table', async () => {
    const sheet = (await build(['A', 'B'], [])).get('xl/worksheets/sheet1.xml')!
    expect(sheet).toContain('<dimension ref="A1:B1"/>')
  })
})
