// A person's initials (C15): the first letters of the first and last words of their name,
// with spaces, dots, hyphens and underscores separating words. One word gives one letter.

export function initials(name: string): string {
  const words = name.split(/[\s._-]+/).filter(Boolean)
  if (words.length === 0) return ''
  const ends = words.length === 1 ? [words[0]] : [words[0], words[words.length - 1]]
  // Array.from keeps a letter outside the Basic Multilingual Plane whole.
  return ends.map((w) => Array.from(w)[0].toUpperCase()).join('')
}
