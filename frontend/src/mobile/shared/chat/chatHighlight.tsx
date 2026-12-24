import { Fragment } from 'react'
import { normalizeSearch } from '../../../shared/utils/normalizeSearch'

export function renderHighlightedText(text: string, rawQuery: string, markClassName = 'rounded-sm bg-amber/35 px-0.5 font-extrabold text-ink') {
  const query = rawQuery.trim()
  if (!text || !query) return text

  const normalizedQuery = normalizeSearch(query)
  if (!normalizedQuery) return text

  // Ánh xạ từng ký tự đã chuẩn hóa về chỉ số ký tự gốc tương ứng
  const normChars: string[] = []
  const indexMap: number[] = []
  for (let i = 0; i < text.length; i++) {
    const mapped = normalizeSearch(text[i])
    for (let j = 0; j < mapped.length; j++) {
      normChars.push(mapped[j])
      indexMap.push(i)
    }
  }

  const normHaystack = normChars.join('')
  const ranges: Array<{ start: number; end: number }> = []
  let searchFrom = 0

  while (searchFrom < normHaystack.length) {
    const foundIdx = normHaystack.indexOf(normalizedQuery, searchFrom)
    if (foundIdx === -1) break
    const matchEndNorm = foundIdx + normalizedQuery.length - 1
    const origStart = indexMap[foundIdx]
    const origEnd = indexMap[matchEndNorm] + 1
    if (origStart !== undefined && origEnd !== undefined && origEnd > origStart) {
      const prev = ranges.at(-1)
      if (prev && origStart <= prev.end) {
        prev.end = Math.max(prev.end, origEnd)
      } else {
        ranges.push({ start: origStart, end: origEnd })
      }
    }
    searchFrom = foundIdx + Math.max(1, normalizedQuery.length)
  }

  if (ranges.length === 0) return text

  const nodes: React.ReactNode[] = []
  let cursor = 0
  ranges.forEach(({ start, end }, idx) => {
    if (start > cursor) {
      nodes.push(<Fragment key={`plain-${idx}-${cursor}`}>{text.slice(cursor, start)}</Fragment>)
    }
    nodes.push(
      <mark key={`mark-${idx}-${start}`} className={markClassName}>
        {text.slice(start, end)}
      </mark>,
    )
    cursor = end
  })
  if (cursor < text.length) {
    nodes.push(<Fragment key={`tail-${cursor}`}>{text.slice(cursor)}</Fragment>)
  }
  return nodes
}
