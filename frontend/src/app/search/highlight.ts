// Split a name around the searched text, ignoring case, so the match can be set in semibold.

export type Highlighted = { before: string; match: string; after: string }

export function highlight(name: string, text: string): Highlighted {
  const lowerName = name.toLowerCase()
  const lowerText = text.trim().toLowerCase()
  const at = lowerText ? lowerName.indexOf(lowerText) : -1
  // A few letters change length when lower-cased; then positions don't line up, so skip it.
  if (at < 0 || lowerName.length !== name.length) return { before: name, match: '', after: '' }
  const end = at + lowerText.length
  return { before: name.slice(0, at), match: name.slice(at, end), after: name.slice(end) }
}
