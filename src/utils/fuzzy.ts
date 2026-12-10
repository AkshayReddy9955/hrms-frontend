// Typo-tolerant matching used by every client-side search/filter box. Mirrors
// the database function hrms_fuzzy_match so typed searches behave the same
// whether the list is filtered here or on the server.

/** Edit distance with adjacent transposition ("jhon" -> "john" = 1). Gives up early once past maxD. */
function osaDistance(a: string, b: string, maxD: number): number {
  const sa = a.slice(0, 40)
  const sb = b.slice(0, 40)
  const la = sa.length
  const lb = sb.length
  if (Math.abs(la - lb) > maxD) return maxD + 1
  const d: number[][] = Array.from({ length: la + 1 }, (_, i) => {
    const row = new Array<number>(lb + 1).fill(0)
    row[0] = i
    return row
  })
  for (let j = 0; j <= lb; j++) d[0][j] = j
  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = sa[i - 1] === sb[j - 1] ? 0 : 1
      let v = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && sa[i - 1] === sb[j - 2] && sa[i - 2] === sb[j - 1]) {
        v = Math.min(v, d[i - 2][j - 2] + 1)
      }
      d[i][j] = v
    }
  }
  return d[la][lb]
}

const splitWords = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** True when `needle` plausibly matches `haystack`: substring, or every typed word is within 1-2 typos of a word in it. */
export function fuzzyMatch(haystack: string | null | undefined, needle: string): boolean {
  const n = needle.trim().toLowerCase()
  if (!n) return true
  const h = (haystack ?? '').toLowerCase()
  if (h.includes(n)) return true
  const hWords = splitWords(h)
  const tokens = splitWords(n)
  if (tokens.length === 0) return false
  return tokens.every((tok) => {
    const maxD = tok.length <= 3 ? 0 : tok.length <= 5 ? 1 : 2
    return hWords.some(
      (w) =>
        w.includes(tok) ||
        (maxD > 0 && (osaDistance(w, tok, maxD) <= maxD || osaDistance(w.slice(0, tok.length), tok, maxD) <= maxD)),
    )
  })
}

/** Convenience for filtering a list: matches if any of the given fields fuzzy-matches the query. */
export function fuzzyFilter<T>(items: T[], query: string, fields: (item: T) => Array<string | null | undefined>): T[] {
  if (!query.trim()) return items
  return items.filter((item) => fields(item).some((f) => fuzzyMatch(f, query)))
}
