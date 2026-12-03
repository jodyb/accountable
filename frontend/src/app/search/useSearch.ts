// Search on the server after a short pause in typing, keeping the last results while
// the next ones load (R45, R46).
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, type SearchResults } from '../../lib/api'

export const MIN_LENGTH = 2
export const PAUSE_MS = 200

function useSettled(value: string, ms: number): string {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}

export function useSearch(text: string) {
  const q = useSettled(text.trim(), PAUSE_MS)
  const enabled = q.length >= MIN_LENGTH
  const query = useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return { ...query, q, enabled }
}
